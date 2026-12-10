// Sending SMS and email. Small interfaces so the provider can change (Arkesel → Hubtel, Zoho →
// anything SMTP) without touching the rest. The console drivers print the message instead —
// development only; production refuses to start with them.
import nodemailer from 'nodemailer';
import type { Config } from './config.ts';

export interface Sms { send(to: string, text: string): Promise<void> }
export interface Mailer { send(to: string, subject: string, text: string, html?: string): Promise<void> }

export function smsDriver(config: Config['sms'], log: (line: string) => void = console.log): Sms {
  if (config.driver === 'console') return { async send(to, text) { log(`[sms → ${to}] ${text}`); } };
  if (!config.apiKey) throw new Error('ARKESEL_API_KEY is not set');
  const apiKey = config.apiKey;
  return {
    // Arkesel SMS API v2: https://developers.arkesel.com
    async send(to, text) {
      const res = await fetch('https://sms.arkesel.com/api/v2/sms/send', {
        method: 'POST',
        headers: { 'api-key': apiKey, 'content-type': 'application/json' },
        body: JSON.stringify({ sender: config.sender, message: text, recipients: [to.replace(/^\+/, '')] }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) throw new Error(`SMS failed (${res.status})`);
    },
  };
}

export function mailDriver(config: Config['email'], log: (line: string) => void = console.log): Mailer {
  if (config.driver === 'console') return { async send(to, subject, text) { log(`[email → ${to}] ${subject}\n${text}`); } };
  if (!config.smtpUrl) throw new Error('SMTP_URL is not set');
  const transport = nodemailer.createTransport(config.smtpUrl);
  return { async send(to, subject, text, html) { await transport.sendMail({ from: config.from, to, subject, text, html }); } };
}

// Collects messages instead of sending them (tests).
export function recorder() {
  const sms: { to: string; text: string }[] = [], mail: { to: string; subject: string; text: string; html?: string }[] = [];
  return {
    sms, mail,
    smsDriver: { async send(to: string, text: string) { sms.push({ to, text }); } } as Sms,
    mailDriver: { async send(to: string, subject: string, text: string, html?: string) { mail.push({ to, subject, text, html }); } } as Mailer,
  };
}
