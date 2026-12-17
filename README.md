# gtechinfra

Open public/index.html to preview the design. The working forms require the Vercel runtime. Deploy this directory as the Vercel root with the Other preset, public output and no build command. Do not deploy public alone.

The website is static HTML. Edit public/css/site.css and public/js/site.js for the navigation, dialogs, project search, carousels and layout. Inner pages retain some layout utilities from the original theme. The bridge in crossing.png is an AI-generated illustration, not a portfolio reference. The Signature Bridge project spotlight uses the supplied photograph.

Run npm test to check links and simulate API submissions. Run npx vercel dev for local end-to-end checks. Use a preview deployment before changing production.

The existing api/forms.js uses RESEND_API_KEY and MAIL_FROM. Set these in Vercel for each deployment environment, using a sender verified in Resend. Never commit keys. Google Workspace handles the recipient inbox separately. Test mail delivery to info@gtechinfra.in with a contact request and a sample application. Files up to 4 MB are forwarded in memory. Treat incoming files as untrusted. Configure rate limits for the forms endpoint and legacy paths before launch.
