import { config } from "./config.js";
import { decrypt, github, HttpError } from "./github.js";
import { SyncJob, User } from "./models.js";
import tls from "node:tls";

export async function sendSmtpMail(to: string, subject: string, body: string) {
  const socket = tls.connect({
    host: config.smtpHost,
    port: config.smtpPort,
    servername: config.smtpHost,
  });
  let buffer = "";
  const waitForReply = () =>
    new Promise<string>((resolve, reject) => {
      const onData = (chunk: Buffer) => {
        buffer += chunk.toString("utf8");
        const lines = buffer.split("\r\n");
        buffer = lines.pop() || "";
        const reply = lines.find((line) => /^\d{3} /.test(line));
        if (reply) {
          socket.off("data", onData);
          resolve(reply);
        }
      };
      socket.on("data", onData);
      socket.once("error", reject);
    });
  const command = async (line: string, expected: RegExp) => {
    socket.write(line + "\r\n");
    const reply = await waitForReply();
    if (!expected.test(reply))
      throw new Error("SMTP rejected command: " + reply);
  };
  try {
    if (!(await waitForReply()).startsWith("220"))
      throw new Error("SMTP unavailable");
    await command("EHLO codecred.local", /^250/);
    await command("AUTH LOGIN", /^334/);
    await command(Buffer.from(config.smtpUser).toString("base64"), /^334/);
    await command(
      Buffer.from(config.smtpPassword.replace(/\s+/g, "")).toString("base64"),
      /^235/,
    );
    await command(
      "MAIL FROM:<" + config.mailFrom.replace(/^.*<|>.*$/g, "") + ">",
      /^250/,
    );
    await command("RCPT TO:<" + to + ">", /^(250|251)/);
    await command("DATA", /^354/);
    const from = config.mailFrom.includes("<")
      ? config.mailFrom
      : "CodeCred <" + config.mailFrom + ">";
    socket.write(
      "From: " +
        from +
        "\r\n" +
        "To: " +
        to +
        "\r\n" +
        "Subject: " +
        subject +
        "\r\n" +
        "Content-Type: text/plain; charset=utf-8\r\n" +
        "\r\n" +
        body.replace(/^\./gm, "..") +
        "\r\n.\r\n",
    );
    await waitForReply();
    socket.write("QUIT\r\n");
  } finally {
    socket.end();
  }
}

export async function deliverProfileDownloadEmail(user: any) {
  if (!config.smtpUser || !config.smtpPassword || !user?.token) return;
  const addresses = await github<
    { email: string; primary: boolean; verified: boolean }[]
  >("/user/emails", decrypt(user.token));
  const recipient = addresses.find(
    ({ primary, verified, email }) =>
      primary &&
      verified &&
      !email.toLowerCase().endsWith("@users.noreply.github.com"),
  );
  if (!recipient) return;
  const profileUrl = new URL(`/u/${user.username}`, config.frontend);
  await sendSmtpMail(
    recipient.email,
    "Your CodeCred profile was downloaded",
    [
      "A recruiter-ready copy of your CodeCred profile was downloaded.",
      "Keep this public profile link handy: " + profileUrl,
    ].join("\n\n"),
  );
}

export async function deliverSyncEmail() {
  const now = new Date();
  const job = await SyncJob.findOneAndUpdate(
    { mailAt: { $lte: now }, mailAttempts: { $lt: 6 } },
    {
      $set: { mailAt: new Date(now.getTime() + 120000) },
      $inc: { mailAttempts: 1 },
    },
    { new: true, sort: { mailAt: 1 } },
  );
  if (!job) return;
  const filter = {
    _id: job._id,
    mailRun: job.mailRun,
    mailAttempts: job.mailAttempts,
  };
  const clear = () =>
    SyncJob.updateOne(filter, { $unset: { mailAt: 1, mailRun: 1 } });
  try {
    const user = await User.findById(job.owner).select("+token");
    if (!user?.connected || !user.syncEmail || !user.token) {
      await clear();
      return;
    }
    const addresses = await github<
      { email: string; primary: boolean; verified: boolean }[]
    >("/user/emails", decrypt(user.token));
    const recipient = addresses.find(
      ({ primary, verified, email }) =>
        primary &&
        verified &&
        !email.toLowerCase().endsWith("@users.noreply.github.com"),
    );
    if (!recipient) {
      await clear();
      return;
    }
    await sendSmtpMail(
      recipient.email,
      "Your CodeCred repository sync is complete",
      [
        "Your public repository sync is complete.",
        "Analyzed: " +
          job.mailAnalyzed +
          ". Skipped or unavailable: " +
          job.mailSkipped +
          ".",
        "Open your dashboard to review the results: " +
          new URL("/dashboard", config.frontend),
      ].join("\n\n"),
    );
    await clear();
  } catch (error) {
    if ((job.mailAttempts ?? 0) >= 6) {
      await clear();
      console.warn("Could not send a repository sync email after retries.");
      return;
    }
    const delay = Math.min(3600000, 60000 * 2 ** (job.mailAttempts ?? 1));
    await SyncJob.updateOne(filter, {
      $set: {
        mailAt:
          error instanceof HttpError && error.retryAt
            ? error.retryAt
            : new Date(Date.now() + delay),
      },
    });
  }
}
