import { config } from "./config.js";
import { decrypt, github, HttpError } from "./github.js";
import { SyncJob, User } from "./models.js";
import tls from "node:tls";

export async function sendSmtpMail(
  to: string,
  subject: string,
  body: string,
  html = body,
) {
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
        "Content-Type: text/html; charset=utf-8\r\n" +
        "\r\n" +
        html.replace(/^\./gm, "..") +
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
  const html = emailTemplate(
    "Your recruiter-ready profile is ready",
    "Your CodeCred profile was downloaded successfully.",
    `<p>Keep your public profile link ready when you apply or introduce your work.</p><a class="button" href="${profileUrl}">Open my CodeCred profile</a>`,
  );
  await sendSmtpMail(
    recipient.email,
    "Your CodeCred profile was downloaded",
    [
      "A recruiter-ready copy of your CodeCred profile was downloaded.",
      "Keep this public profile link handy: " + profileUrl,
    ].join("\n\n"),
    html,
  );
}

function emailTemplate(title: string, intro: string, content: string) {
  return `<!doctype html><html><body style="margin:0;background:#eef3ed;font-family:Arial,sans-serif;color:#17231d"><div style="max-width:620px;margin:32px auto;padding:0 16px"><div style="background:#173e31;border-radius:18px 18px 0 0;padding:28px 32px;color:#fff"><div style="font-size:13px;letter-spacing:2px;font-weight:bold;color:#c8ead3">CODECRED · REAL WORK, CLEARLY SHOWN</div><h1 style="font-size:28px;line-height:1.2;margin:24px 0 0">${title}</h1></div><div style="background:#fff;border:1px solid #dce7dc;border-top:0;border-radius:0 0 18px 18px;padding:30px 32px;font-size:16px;line-height:1.6"><p>${intro}</p>${content}<p style="margin-top:32px;color:#607267;font-size:12px">You are receiving this because CodeCred is connected to your GitHub account.</p></div></div></body></html>`;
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
      emailTemplate(
        "Your repository proof is up to date",
        "Your CodeCred repository sync has finished.",
        `<div style="display:flex;gap:12px;margin:24px 0"><div style="padding:16px;background:#edf3e8;border-radius:12px"><strong style="font-size:24px">${job.mailAnalyzed}</strong><br><span style="font-size:12px;color:#607267">analyzed</span></div><div style="padding:16px;background:#edf3e8;border-radius:12px"><strong style="font-size:24px">${job.mailSkipped}</strong><br><span style="font-size:12px;color:#607267">skipped</span></div></div><a style="display:inline-block;background:#176b45;color:#fff;padding:12px 18px;border-radius:8px;text-decoration:none;font-weight:bold" href="${new URL("/dashboard", config.frontend)}">Review my dashboard ↗</a>`,
      ),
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
