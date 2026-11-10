# Configure the Brevo API key in Cloudflare

The site sends enquiry email through Cloudflare Pages Functions. The key is read from the server binding `BREVO_API_KEY`; it is not included in browser files or `mail_config.json`.

## Add the production secret

1. Sign in to the Cloudflare dashboard and open **Workers & Pages**.
2. Select the Nellai Nexus Pages project.
3. Open **Settings → Variables and Secrets**.
4. In **Production**, choose **Add** and select **Secret**.
5. Set the variable name to `BREVO_API_KEY`.
6. Paste the newly generated restricted Brevo API key into the secret value field.
7. Save the setting. Redeploy the site from the approved production revision so the Functions receive the secret.

Add the same secret to **Preview** only if preview deployments need to send real email. Local automated tests mock Brevo and do not need a key.

Never add the key to source files, `mail_config.json`, browser settings, test fixtures, or chat. The previously exposed key should be revoked in Brevo.
