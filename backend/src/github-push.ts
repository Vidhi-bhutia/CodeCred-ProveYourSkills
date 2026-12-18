import { createHmac, timingSafeEqual } from "node:crypto";
import type { Request, Response } from "express";
import mongoose from "mongoose";
import { z } from "zod";
import { config, configured } from "./config.js";
import { Repository, SyncJob, User } from "./models.js";

const pushSchema = z.object({
  ref: z.string(),
  after: z.string().regex(/^[0-9a-f]{40}$/),
  deleted: z.boolean(),
  repository: z.object({
    id: z.number(),
    private: z.boolean(),
    default_branch: z.string(),
    owner: z.object({ id: z.number() }),
  }),
});

export function validPushSignature(
  body: Buffer,
  secret: string,
  signature = "",
) {
  if (!/^sha256=[a-f0-9]{64}$/.test(signature)) return false;
  const expected = createHmac("sha256", secret).update(body).digest();
  return timingSafeEqual(expected, Buffer.from(signature.slice(7), "hex"));
}

export async function githubPush(req: Request, res: Response) {
  if (!config.githubPushSecret) return res.sendStatus(404);
  if (
    !Buffer.isBuffer(req.body) ||
    !validPushSignature(
      req.body,
      config.githubPushSecret,
      req.get("X-Hub-Signature-256"),
    )
  ) {
    return res.sendStatus(401);
  }
  if (req.get("X-GitHub-Event") !== "push") return res.sendStatus(204);
  let body: unknown;
  try {
    body = JSON.parse(req.body.toString("utf8"));
  } catch {
    return res.sendStatus(400);
  }
  const parsed = pushSchema.safeParse(body);
  if (!parsed.success) return res.sendStatus(400);
  const { repository, ref, after, deleted } = parsed.data;
  if (
    repository.private ||
    deleted ||
    ref !== "refs/heads/" + repository.default_branch
  )
    return res.sendStatus(204);
  if (!configured() || mongoose.connection.readyState !== 1)
    return res.sendStatus(503);

  const receivedAt = new Date();
  const [tracked, owner] = await Promise.all([
    Repository.distinct("owner", {
      githubId: repository.id,
      eligible: true,
      analyzedSha: { $ne: after },
    }),
    User.findOne({ githubId: String(repository.owner.id), connected: true })
      .select("_id")
      .lean(),
  ]);
  if (
    owner &&
    !(await Repository.exists({ owner: owner._id, githubId: repository.id }))
  )
    tracked.push(owner._id);
  if (tracked.length) {
    await Repository.updateMany(
      {
        owner: { $in: tracked },
        githubId: repository.id,
        eligible: true,
        analyzedSha: { $ne: after },
      },
      { $max: { pushReceivedAt: receivedAt } },
    );
    await SyncJob.updateMany(
      {
        owner: { $in: tracked },
        state: { $in: ["queued", "running", "waiting"] },
      },
      { $max: { pushAt: receivedAt } },
    );
    await SyncJob.updateMany(
      { owner: { $in: tracked }, state: "completed" },
      { $min: { nextCheckAt: receivedAt } },
    );
  }
  return res.sendStatus(202);
}
