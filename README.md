# QuizJS

Unofficial web app for Quiz. The app runs completely client-side in the user’s browser. Supports creating new accounts, playing and creating games.
To communicate with the official servers, the app needs a server side proxy script (due to CORS not being enabled): `proxy.php`.
The account information is stored in the browser’s localStorage.

Before building the app, create your own `settings.ts` file in `src/` by copying `settings.sample.ts`.

Build app:

    pnpm install
    pnpm run build

Copy the files in `dist/` to your webspace and open index.html in your browser.
The build uses relative URLs, so it can be served from any sub path.
Run `pnpm run preview` to serve the built `dist/` locally.

## Develop

After first clone and after updating:

    pnpm install

Start the Vite dev server with hot reloading:

    pnpm run dev

The service worker is only registered in production builds.
`pnpm run bundle-report` builds the app and opens a bundle size report.

## License

Copyright: AsamK 2018

Licensed under the GPLv3: http://www.gnu.org/licenses/gpl-3.0.html
