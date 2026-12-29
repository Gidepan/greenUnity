# Green Unity Africa Foundation

Static, multi-page foundation website. Open `index.html` in a browser to view it; no local build step or external font/image downloads are required. The English/Kiswahili/German choice is saved in the browser. The embedded OpenStreetMap on the home page requires an internet connection.

## Structure

- `index.html`: home page
- `about.html`: foundation background, values and mission
- `programs.html`: full descriptions of all six program areas
- `impact.html`: published impact figures and approach
- `get-involved.html`: volunteering, child sponsorship, partnerships, fundraising and updates
- `gallery.html`: public photos and videos with administrator-only uploads
- `admin.html`: administrator sign-in and gallery media management
- `donate.html`: NMB Bank transfer details and WhatsApp contact
- `contact.html`: contact details and enquiry form
- `assets/css/site.css`: shared styling and responsive layouts
- `assets/js/site.js`: mobile navigation, translations and email handoff forms
- `assets/js/translations.js`: English/Kiswahili copy
- `assets/images/`: local copies of the foundation’s published photographs
- `assets/js/gallery.js`: Supabase gallery, sign-in and upload client
- `assets/js/gallery-config.js`: public Supabase project URL and anon key
- `supabase/gallery-setup.sql`: gallery schema, public-read and admin-only storage policies

The donation and contact forms open the visitor’s email app. They do not process payments or send messages automatically; a server-side form/payment integration would be needed for that.

## Gallery setup

The gallery uses the configured Supabase project for administrator sign-in, metadata and public image/video storage. Visitors view `gallery.html`; administrators use the **Admin panel** link in the footer to open `admin.html` and sign in before managing media. The browser configuration contains only the Supabase project URL and public publishable key; never put a service-role/secret key in this website.

1. Create a Supabase project.
2. The connected project URL and public publishable key are configured in `assets/js/gallery-config.js`. Keep only public browser keys here.
3. In **Authentication → URL Configuration**, set the site URL to `https://gidepan.github.io/greenUnity/` and add `https://gidepan.github.io/greenUnity/gallery.html` as a redirect URL. Run `supabase/gallery-setup.sql` in the Supabase SQL Editor. It creates a public-read `gallery-media` bucket limited to 50 MB per file and the supported image/video MIME types, and applies row-level policies so only listed administrators can upload or delete.
4. Invite the administrator(s) from **Authentication → Users**. In the SQL Editor, add each invited account to the administrator allow-list, replacing the example email:

   ```sql
   insert into public.gallery_admins (user_id)
   select id from auth.users where email = 'admin@example.org'
   on conflict (user_id) do nothing;
   ```

5. Disable public sign-ups in Supabase Authentication settings. Administrators sign in from the Gallery page using their invited account; there is no public registration form.
6. Deploy the site after configuring the Supabase URL/key. The public gallery displays uploaded media; only accounts listed in `gallery_admins` can upload or remove it.

## GitHub Pages

The workflow in `.github/workflows/pages.yml` deploys the static site to GitHub Pages whenever changes are pushed to `main`. The project site URL is `https://gidepan.github.io/greenUnity/` after the first deployment completes.