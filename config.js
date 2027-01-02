/* TCGplayer affiliate links.
   After TCGplayer approves you on Impact, create a tracking link to any TCGplayer page.
   Paste the part up to and including "u=" between the quotes, for example:
     "https://partner.tcgplayer.com/c/1234567/1234567/12345?u="
   Every TCGplayer link on the site then carries your code, and the disclosure
   that TCGplayer and the FTC require appears at the top of the page. */
var AFFILIATE_PREFIX = "";

/* Impact's tag in index.html can turn plain TCGplayer links into affiliate links by itself.
   Keep this true while that tag is there, so the disclosure always shows. */
var IMPACT_TAG = true;

/* Logins with Google and Discord, run by Supabase. To turn them on, replace null with your project's
   address and its publishable key, for example:
     { url: "https://abcdefgh.supabase.co", key: "sb_publishable_..." }
   Both are meant to be public; the rules in supabase.sql protect people's data.
   NEVER put a secret or service_role key here. While this is null, watchlists stay on each visitor's device. */
var SUPABASE = null;
/* Visitor counter, run by GoatCounter (goatcounter.com). Paste the code you chose there, for example "riftprices"
   if your dashboard is riftprices.goatcounter.com. While this is empty, nothing is counted. */
var COUNTER = "";
if (typeof module !== "undefined") module.exports = { AFFILIATE_PREFIX: AFFILIATE_PREFIX, IMPACT_TAG: IMPACT_TAG, SUPABASE: SUPABASE, COUNTER: COUNTER };
