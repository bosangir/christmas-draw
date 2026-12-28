# The Christmas Draw

Seventeen participants, seventeen letters. Adults can draw adults or children. Children draw adults. Every participant gives and receives one gift. The letter makes the pick, and the server chooses a random eligible recipient while preserving a valid draw for the people still waiting.

## Try it locally

Open index.html in your browser. The practice draw uses local browser storage. It is independent of the shared draw.

## Set up the shared family draw

1. Create a new standalone project at https://script.google.com/ and paste the contents of the supplied Code.gs into its script editor.
2. Select **Deploy → New deployment → Web app**. Choose **Execute as me**, and give access to **Anyone** so family members can draw without a Google login. Authorise and deploy. Open the deployed URL in a private browser window. It should show a JSON response with ready set to true.
3. Paste the deployed **/exec** URL into DRAW_ENDPOINT in config.js. Keep the quotes.
4. Put index.html, style.css, config.js, draw.js and app.js in the root of a GitHub repository. Under **Settings → Pages**, publish from your default branch and the root folder. Use a new repository if your other Pages site is already in use.
5. Visit the Pages URL. The practice banner should be gone. Share the link privately with the family.

The app uses one letter and one assignment per name, stored centrally. Open the family link in separate browser tabs for different family members sharing one device, or choose each name in turn in the same tab. The selected person's result survives reloads in the same tab. Keep the tab open or write the recipient down privately. Name selection is based on trust. Anyone with the link can claim an unused name. GitHub Pages and the web app may be public, so publishing the supplied roster can expose the first names and group labels.

For a real cross-device rehearsal, use a separate Apps Script project so test picks leave the family draw untouched.

## Shuffle and reset

Participants can use **Shuffle letters** to rearrange the available letters on their screen. It does not change picks or assignments. To clear a shared draw, open the Apps Script project as its owner, select `resetDrawAsAdmin` in the editor and click **Run**. This clears all claims and assignments. Each year's picks are stored under their own `DRAW_ID` in Code.gs, so changing it starts a new draw. Set `LAST_DRAW_ID` to the previous year's name so nobody draws the same person twice in a row. This leaves earlier years archived in the script properties. Keep edit access to the script restricted to the draw administrator.
