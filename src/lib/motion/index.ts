/**
 * The motion entry point.
 *
 * The page choreography and the shell's navigation transitions live in
 * separate modules; the site bootstrap reads their shared exports here.
 */
export { startRooms } from "./roomMotion";
export { attachVisitMotion, initShellMotion } from "./shellMotion";
