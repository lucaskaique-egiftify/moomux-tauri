import { shallowReactive } from "vue";
import { normalizeHost } from "./host.js";

const host = (localStorage.getItem("host") || "").trim();

// UI state that more than one region reads. app.js owns the writes for now.
export const store = shallowReactive({
  host,                                            // the computer this page talks to; "" is the local one
  activeComputer: normalizeHost(host) || host,
  snapshot: { sessions: [], views: {} },           // latest Watch snapshot
  online: false,                                   // the Watch stream is up
  switching: false,                                // a computer switch is in flight
  selected: null,                                  // selected session id
  pane: null,                                      // the attached terminal pane for `selected`
  showingPaneDetails: false,                       // the phone shows details over a live pane
  folderFirst: localStorage.getItem("folderFirst") === "true",
  forms: shallowReactive({}),                      // installForms options plus the create and manage sheets' controllers, filled by forms.js and the sheets
  dispatch: null,                                  // sessionAction(method, args), set by app.js
});
