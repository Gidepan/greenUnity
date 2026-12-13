# Green Unity Africa Foundation

Static, multi-page foundation website. Open `index.html` in a browser to view it; no build step or external font/image downloads are required. The English/Kiswahili choice is saved in the browser. The embedded OpenStreetMap on the home page requires an internet connection.

## Structure

- `index.html`: home page
- `about.html`: foundation background, values and mission
- `programs.html`: full descriptions of all six program areas
- `impact.html`: published impact figures and approach
- `get-involved.html`: volunteering, child sponsorship, partnerships, fundraising and updates
- `donate.html`: published mobile-money and bank-transfer instructions
- `contact.html`: contact details and enquiry form
- `assets/css/site.css`: shared styling and responsive layouts
- `assets/js/site.js`: mobile navigation and email handoff forms
- `assets/js/translations.js`: English/Kiswahili copy
- `assets/images/`: local copies of the foundation’s published photographs

The donation and contact forms open the visitor’s email app. They do not process payments or send messages automatically; a server-side form/payment integration would be needed for that.

## GitHub Pages

The workflow in `.github/workflows/pages.yml` deploys the static site to GitHub Pages whenever changes are pushed to `main`. The project site URL is `https://gidepan.github.io/greenUnity/` after the first deployment completes.