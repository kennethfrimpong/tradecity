import { readFileSync } from 'node:fs';

export const cityPostcardPath = '/auth/email/junction-road.jpg';
export const cityPostcardImage = readFileSync(new URL('./assets/city-postcard.jpg', import.meta.url));

export function signInEmail(publicOrigin: string, code: string, expiresInMinutes: number): string {
  const assetUrl = (path: string) => new URL(path, publicOrigin).href
    .replaceAll('&', '&amp;').replaceAll('"', '&quot;');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light dark">
  <meta name="supported-color-schemes" content="light dark">
  <title>Your TradeCity sign-in code</title>
  <style>
    :root { color-scheme: light dark; supported-color-schemes: light dark; }
    @media (prefers-color-scheme: dark) {
      .page { background-color: #19151b !important; }
      .postcard { background-color: #261d24 !important; border-color: #66505e !important; color: #f7eee6 !important; }
      .brand { color: #efb88e !important; }
      .copy { color: #f7eee6 !important; }
      .code { color: #ffe1cc !important; }
      .note { border-color: #6e505f !important; color: #dcc5cf !important; }
    }
  </style>
</head>
<body class="page" style="margin:0;padding:0;background-color:#f7f1eb;">
  <table class="page" role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#f7f1eb" style="background-color:#f7f1eb;">
    <tr><td align="center" style="padding:20px 12px;">
      <!--[if mso]><table role="presentation" width="584" align="center"><tr><td><![endif]-->
      <table class="postcard" role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#fffaf4" style="max-width:584px;background-color:#fffaf4;border:1px solid #d9c7b7;border-radius:13px;overflow:hidden;text-align:left;font-family:Arial,sans-serif;color:#221e25;">
        <tr><td style="padding:0;">
          <img src="${assetUrl('/api' + cityPostcardPath)}" width="584" alt="Junction Road in TradeCity" style="display:block;width:100%;max-width:584px;height:auto;border:0;background-color:#695446;color:#fffaf4;font:14px Arial,sans-serif;">
        </td></tr>
        <tr><td style="padding:21px 22px 26px;">
          <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 16px;">
            <tr>
              <td style="padding-right:9px;">
                <img src="${assetUrl('/assets/market-square.png')}" width="32" height="32" alt="" style="display:block;border:0;">
              </td>
              <td class="brand" style="font:700 19px/1.2 Arial,sans-serif;color:#62422f;">TradeCity</td>
            </tr>
          </table>
          <h1 class="copy" style="margin:0;font:700 28px/1.18 Arial,sans-serif;color:#221e25;">Your sign-in code</h1>
          <p class="copy" style="margin:10px 0 0;font:15px/1.5 Arial,sans-serif;color:#221e25;">Enter this code in TradeCity.</p>
          <p class="code" style="margin:12px 0 0;font:700 40px/1.15 Consolas,monospace;letter-spacing:0.11em;color:#342430;">${code}</p>
          <p class="copy" style="margin:10px 0 0;font:700 14px/1.5 Arial,sans-serif;color:#221e25;">Expires in ${expiresInMinutes} minutes</p>
          <p class="note" style="margin:14px 0 0;padding-top:12px;border-top:1px solid #ddcec5;font:13px/1.5 Arial,sans-serif;color:#57464e;">If you didn’t request a code, you can ignore this email.</p>
        </td></tr>
      </table>
      <!--[if mso]></td></tr></table><![endif]-->
    </td></tr>
  </table>
</body>
</html>`;
}
