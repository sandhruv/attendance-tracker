# Location privacy

AttendTrack discloses on sign-in that location is collected during confirmed active shifts and that authorized HR users can view captured routes. Android shows a persistent notification while the foreground location service runs. Location is not designed to be collected after confirmed check-out.

The employee controls the shift lifecycle in the app. Check-in requires a current location and server confirmation; only then does native tracking start. A failed check-out request leaves the session active and collection running so that attendance state is not falsely marked complete.

The organization must define the lawful basis/consent model, employee notices, who can view coordinates, retention/deletion periods, incident response, and subject-access processes before real workforce use. Location data is sensitive. Do not treat isolated GPS integrity anomalies as proof of misconduct.

Android permission prompts and service notifications must remain visible and truthful. The app does not request contacts, SMS, microphone, or camera permissions. Google Play distribution requires an accurate background-location declaration and policy review; enterprise distribution still requires organizational approval and applicable privacy review.
