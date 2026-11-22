// Volunteer / Trainee listings are fully built but can't be posted yet.
// While this is false:
//   - /submit shows "Volunteer / Trainee" greyed out ("coming soon") and Job stays selected
//   - the API ignores listingType and always stores 'job'
// Flip to true to open posting. (/volunteer-jobs, the database column and the trigger that copies
// listing_type onto the published job are already live.)
export const VOLUNTEER_LISTINGS_OPEN = false;
