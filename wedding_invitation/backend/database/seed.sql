-- ============================================================
-- Seed Data — Ananya & Rohan Wedding Database (Udaipur 2027)
-- ============================================================

PRAGMA foreign_keys = ON;

-- 1. Events
INSERT OR IGNORE INTO events (id, title, short_label, event_date, start_utc, end_utc, location) VALUES
  ('mehendi',   'Welcome High Tea & Mehendi',                 'Mehendi',   '2027-02-14', '20270214T083000Z', '20270214T120000Z', 'Jasmine Lawn, The Courtyard Estate, Udaipur'),
  ('sangeet',   'Sangeet Under the Stars',                    'Sangeet',   '2027-02-14', '20270214T140000Z', '20270214T183000Z', 'Grand Mirror Pavilion, The Courtyard Estate, Udaipur'),
  ('haldi',     'Haldi & Sunshine Brunch',                    'Haldi',     '2027-02-15', '20270215T043000Z', '20270215T073000Z', 'Mango Orchard, The Courtyard Estate, Udaipur'),
  ('ceremony',  'The Pheras & Wedding Ceremony',              'Pheras',    '2027-02-15', '20270215T110000Z', '20270215T140000Z', 'Lakeside Sandstone Mandap, The Courtyard Estate, Udaipur'),
  ('reception', 'Farewell Champagne Reception',               'Reception', '2027-02-16', '20270216T063000Z', '20270216T100000Z', 'Terrace Colonnade, The Courtyard Estate, Udaipur');

-- 2. Sample Guests / RSVPs
INSERT OR IGNORE INTO guests
  (code, name, email, attendance, guest_count, meal_preference, allergies_notes, song_request, source, is_seed, created_at, updated_at)
VALUES
  ('AR-2027-4108', 'Priya & Siddharth Nair',     'priya.nair@example.com',    'yes', 2, 'Vegetarian', 'Peanut allergy (Priya) — please label desserts clearly.',                         'Kesariya — Brahmāstra',                'Direct Invite',      1, '2026-12-18T11:20:00Z', '2026-12-18T11:20:00Z'),
  ('AR-2027-4293', 'Dr. Ramesh & Lata Mehta',    'ramesh.mehta@example.com',  'yes', 2, 'Jain',       'Front-row shaded seating & wheelchair ramp access for Pheras.',                   '',                                     'Family WhatsApp',    1, '2026-12-17T08:45:00Z', '2026-12-17T08:45:00Z'),
  ('AR-2027-4512', 'Maya Sen & Daniel Brooks',   'maya.sen@example.com',      'yes', 2, 'Classic',    'Arriving from London via DEL — need airport pickup (Feb 14, 10:30 AM).',          'Galla Goodiyaan — Dil Dhadakne Do',    'Direct Invite',      1, '2026-12-16T15:10:00Z', '2026-12-16T15:10:00Z'),
  ('AR-2027-4680', 'Aisha Khan',                 'aisha.khan@example.com',    'yes', 1, 'Vegan',      'Dairy-free & gluten-sensitive options requested.',                                'London Thumakda — Queen',              'Save the Date Link', 1, '2026-12-15T19:30:00Z', '2026-12-15T19:30:00Z'),
  ('AR-2027-4774', 'Vikramaditya & Rhea Rao',    'vikram.rao@example.com',    'yes', 3, 'Classic',    'Travelling with 4-year-old — high chair and kids play corner info appreciated.',  'Gallan Mitthiyaan',                    'Direct Invite',      1, '2026-12-14T10:05:00Z', '2026-12-14T10:05:00Z'),
  ('AR-2027-4890', 'Devika Joshi',               'devika.joshi@example.com',  'no',  0, 'Vegetarian', 'Welcoming a baby in February — sending blessings from Seattle!',                  '',                                     'Direct Invite',      1, '2026-12-12T22:15:00Z', '2026-12-12T22:15:00Z');

-- 3. Guest Event Registrations
INSERT OR IGNORE INTO guest_events (guest_code, event_id) VALUES
  ('AR-2027-4108', 'mehendi'), ('AR-2027-4108', 'sangeet'), ('AR-2027-4108', 'haldi'), ('AR-2027-4108', 'ceremony'), ('AR-2027-4108', 'reception'),
  ('AR-2027-4293', 'mehendi'), ('AR-2027-4293', 'haldi'),   ('AR-2027-4293', 'ceremony'), ('AR-2027-4293', 'reception'),
  ('AR-2027-4512', 'mehendi'), ('AR-2027-4512', 'sangeet'), ('AR-2027-4512', 'haldi'), ('AR-2027-4512', 'ceremony'), ('AR-2027-4512', 'reception'),
  ('AR-2027-4680', 'sangeet'), ('AR-2027-4680', 'ceremony'), ('AR-2027-4680', 'reception'),
  ('AR-2027-4774', 'mehendi'), ('AR-2027-4774', 'sangeet'), ('AR-2027-4774', 'haldi'), ('AR-2027-4774', 'ceremony'), ('AR-2027-4774', 'reception');

-- 4. Guest Hashtags / Labels
INSERT OR IGNORE INTO guest_tags (guest_code, tag) VALUES
  ('AR-2027-4108', '#VIP'), ('AR-2027-4108', '#ConfirmedVisit'), ('AR-2027-4108', '#NutAllergy'), ('AR-2027-4108', '#FamilyFriend'),
  ('AR-2027-4293', '#Family'), ('AR-2027-4293', '#VIP'), ('AR-2027-4293', '#NeedsWheelchair'), ('AR-2027-4293', '#JainMeal'),
  ('AR-2027-4512', '#Family'), ('AR-2027-4512', '#AirportPickup'), ('AR-2027-4512', '#InternationalGuest'),
  ('AR-2027-4680', '#CollegeFriend'), ('AR-2027-4680', '#VeganMeal'), ('AR-2027-4680', '#SangeetReady'),
  ('AR-2027-4774', '#WithKids'), ('AR-2027-4774', '#RoomBlockAR2027'), ('AR-2027-4774', '#ConfirmedVisit'),
  ('AR-2027-4890', '#SendingBlessings'), ('AR-2027-4890', '#InternationalGuest');

-- 5. Initial Guestbook Wishes
INSERT OR IGNORE INTO guestbook_wishes (id, name, relationship, message, created_at) VALUES
  ('w-1', 'Neha & Kabir Verma',    'College Friends · Mumbai',     'From late-night library coffee to watching you two build a life together—could not be happier for my favorite pair. Save us a spot on the Sangeet dance floor!', '2026-12-18T09:15:00Z'),
  ('w-2', 'Dr. Ramesh & Lata Mehta', 'Bride''s Aunt & Uncle · Jaipur', 'May your home always echo with laughter, kindness, and the scent of morning jasmine. Counting down the days until we bless you both beside Lake Pichola.', '2026-12-17T12:00:00Z'),
  ('w-3', 'Maya Sen',              'Groom''s Sister · London',     'Ananya, you brought so much grace and warmth into our family from day one. Rohan has never smiled brighter. Here is to forever, adventure, and endless chai.', '2026-12-16T16:40:00Z'),
  ('w-4', 'Arjun Malhotra',        'Childhood Friend · New Delhi', 'Wishing you a lifetime of unhurried Sunday mornings, passport stamps, and teamwork that makes every season softer. So honoured to celebrate with you in Udaipur.', '2026-12-15T18:10:00Z');
