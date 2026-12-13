// The one printed target the AR camera looks for: the ticket from "Endless Line - A4.pdf"
// (built by scripts/make-ticket.py, compiled with MindAR 1.2.5 into ticket.mind).
// The test targets (?target=test, ?target=random) were removed on 13.12.2026: only this ticket
// is recognised. `preview` is the small picture the scan guide shows, so people know what to point at.
import ticketPreview from './assets/targets/ticket-preview.webp?url';

export const TARGET = { mind: 'targets/ticket.mind', preview: ticketPreview, label: 'the ticket' };
