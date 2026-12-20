/* ============================================================
   Wedding Data Catalog — Ananya & Rohan (Udaipur, Feb 2027)
   ============================================================ */
(function (global) {
  'use strict';

  const EVENTS = {
    mehendi: {
      title: 'Welcome High Tea & Mehendi',
      start: '20270214T083000Z', // 2:00 PM IST
      end:   '20270214T120000Z', // 5:30 PM IST
      location: 'Jasmine Lawn, The Courtyard Estate, 14 Rani Road, Udaipur, Rajasthan 313001',
      description: 'Ananya & Rohan Wedding Weekend — Welcome High Tea & Mehendi. Dress code: Courtyard Pastels.'
    },
    sangeet: {
      title: 'Sangeet Under the Stars',
      start: '20270214T140000Z', // 7:30 PM IST
      end:   '20270214T183000Z', // 12:00 AM IST
      location: 'Grand Mirror Pavilion, The Courtyard Estate, 14 Rani Road, Udaipur, Rajasthan 313001',
      description: 'Ananya & Rohan Wedding Weekend — Sangeet Under the Stars. Dress code: Jewel-Toned Festive.'
    },
    haldi: {
      title: 'Haldi & Sunshine Brunch',
      start: '20270215T043000Z', // 10:00 AM IST
      end:   '20270215T073000Z', // 1:00 PM IST
      location: 'Mango Orchard, The Courtyard Estate, 14 Rani Road, Udaipur, Rajasthan 313001',
      description: 'Ananya & Rohan Wedding Weekend — Haldi & Sunshine Brunch. Dress code: Marigold & Ivory.'
    },
    ceremony: {
      title: 'The Pheras & Wedding Ceremony — Ananya & Rohan',
      start: '20270215T110000Z', // 4:30 PM IST
      end:   '20270215T140000Z', // 7:30 PM IST
      location: 'Lakeside Sandstone Mandap, The Courtyard Estate, 14 Rani Road, Udaipur, Rajasthan 313001',
      description: 'The sacred wedding ceremony of Ananya Mehta & Rohan Kapoor. Please be seated by 4:15 PM. Dress code: Traditional Formal.'
    },
    reception: {
      title: 'Farewell Champagne Reception',
      start: '20270216T063000Z', // 12:00 PM IST
      end:   '20270216T100000Z', // 3:30 PM IST
      location: 'Terrace Colonnade, The Courtyard Estate, 14 Rani Road, Udaipur, Rajasthan 313001',
      description: 'Ananya & Rohan Wedding Weekend — Farewell Champagne Reception. Dress code: Relaxed Resort Chic.'
    }
  };

  const REGISTRY_ITEMS = {
    amalfi: {
      eyebrow: 'Honeymoon Fund',
      title: 'Honeymoon in Amalfi',
      desc: 'We are dreaming of a quiet autumn week along the cliffs of Ravello and Positano—sharing handmade pasta, lemon groves, and sunset swims.',
      fields: [
        { label: 'UPI ID (India)', value: 'ananyaandrohan.amalfi@upi' },
        { label: 'Account Name', value: 'Ananya Mehta & Rohan Kapoor' },
        { label: 'Bank Reference (Placeholder)', value: 'HDFC 5010 0482 2027 · IFSC HDFC0000240' },
        { label: 'Suggested Note', value: 'Amalfi Sunset Toast' }
      ]
    },
    home: {
      eyebrow: 'Home Registry',
      title: 'Building Our Home',
      desc: 'Your thoughtful contribution will go toward handloomed linens, artisan ceramics, and warm gathering pieces for our sunlit Mumbai flat.',
      fields: [
        { label: 'UPI ID (India)', value: 'ananyaandrohan.home@upi' },
        { label: 'Account Name', value: 'Rohan Kapoor & Ananya Mehta' },
        { label: 'Bank Reference (Placeholder)', value: 'ICICI 0004 0192 2027 · IFSC ICIC0000004' },
        { label: 'Suggested Note', value: 'For the New Home' }
      ]
    },
    charity: {
      eyebrow: 'Philanthropic Tribute',
      title: "Girls' Education Charity",
      desc: 'In lieu of a traditional gift, we warmly welcome donations in our name to the Mewar Girls Scholarship Collective supporting secondary education across Udaipur.',
      fields: [
        { label: 'Charity Beneficiary', value: 'Mewar Girls Scholarship Collective (Placeholder)' },
        { label: 'UPI ID', value: 'mewarscholars.gift@upi' },
        { label: 'Reference Memo', value: 'AR-2027 Wedding Tribute' },
        { label: 'Concierge Contact', value: 'concierge@ananyaandrohan.wedding' }
      ]
    }
  };

  const SEED_WISHES = [
    {
      id: 'w-1',
      name: 'Neha & Kabir Verma',
      rel: 'College Friends · Mumbai',
      msg: 'From late-night library coffee to watching you two build a life together—could not be happier for my favorite pair. Save us a spot on the Sangeet dance floor!'
    },
    {
      id: 'w-2',
      name: 'Dr. Ramesh & Lata Mehta',
      rel: "Bride's Aunt & Uncle · Jaipur",
      msg: 'May your home always echo with laughter, kindness, and the scent of morning jasmine. Counting down the days until we bless you both beside Lake Pichola.'
    },
    {
      id: 'w-3',
      name: 'Maya Sen',
      rel: "Groom's Sister · London",
      msg: 'Ananya, you brought so much grace and warmth into our family from day one. Rohan has never smiled brighter. Here is to forever, adventure, and endless chai.'
    },
    {
      id: 'w-4',
      name: 'Arjun Malhotra',
      rel: 'Childhood Friend · New Delhi',
      msg: 'Wishing you a lifetime of unhurried Sunday mornings, passport stamps, and teamwork that makes every season softer. So honoured to celebrate with you in Udaipur.'
    }
  ];

  const STORAGE_KEYS = {
    rsvpSingle: 'ar_wedding_rsvp_v1',
    rsvpList: 'ar_wedding_rsvps_v1',
    guestbook: 'ar_wedding_guestbook_v1',
    visits: 'ar_wedding_visits_v1'
  };

  const SEED_RSVPS = [
    {
      code: 'AR-2027-4108',
      name: 'Priya & Siddharth Nair',
      email: 'priya.nair@example.com',
      attendance: 'yes',
      guests: 2,
      meal: 'Vegetarian',
      events: ['mehendi', 'sangeet', 'haldi', 'ceremony', 'reception'],
      allergies: 'Peanut allergy (Priya) — please label desserts clearly.',
      song: 'Kesariya — Brahmāstra',
      tags: ['#VIP', '#ConfirmedVisit', '#NutAllergy', '#FamilyFriend'],
      source: 'Direct Invite',
      isSeed: true,
      updatedAt: '2026-12-18T11:20:00Z'
    },
    {
      code: 'AR-2027-4293',
      name: 'Dr. Ramesh & Lata Mehta',
      email: 'ramesh.mehta@example.com',
      attendance: 'yes',
      guests: 2,
      meal: 'Jain',
      events: ['mehendi', 'haldi', 'ceremony', 'reception'],
      allergies: 'Front-row shaded seating & wheelchair ramp access for Pheras.',
      song: '',
      tags: ['#Family', '#VIP', '#NeedsWheelchair', '#JainMeal'],
      source: 'Family WhatsApp',
      isSeed: true,
      updatedAt: '2026-12-17T08:45:00Z'
    },
    {
      code: 'AR-2027-4512',
      name: 'Maya Sen & Daniel Brooks',
      email: 'maya.sen@example.com',
      attendance: 'yes',
      guests: 2,
      meal: 'Classic',
      events: ['mehendi', 'sangeet', 'haldi', 'ceremony', 'reception'],
      allergies: 'Arriving from London via DEL — need airport pickup (Feb 14, 10:30 AM).',
      song: 'Galla Goodiyaan — Dil Dhadakne Do',
      tags: ['#Family', '#AirportPickup', '#InternationalGuest'],
      source: 'Direct Invite',
      isSeed: true,
      updatedAt: '2026-12-16T15:10:00Z'
    },
    {
      code: 'AR-2027-4680',
      name: 'Aisha Khan',
      email: 'aisha.khan@example.com',
      attendance: 'yes',
      guests: 1,
      meal: 'Vegan',
      events: ['sangeet', 'ceremony', 'reception'],
      allergies: 'Dairy-free & gluten-sensitive options requested.',
      song: 'London Thumakda — Queen',
      tags: ['#CollegeFriend', '#VeganMeal', '#SangeetReady'],
      source: 'Save the Date Link',
      isSeed: true,
      updatedAt: '2026-12-15T19:30:00Z'
    },
    {
      code: 'AR-2027-4774',
      name: 'Vikramaditya & Rhea Rao',
      email: 'vikram.rao@example.com',
      attendance: 'yes',
      guests: 3,
      meal: 'Classic',
      events: ['mehendi', 'sangeet', 'haldi', 'ceremony', 'reception'],
      allergies: 'Travelling with 4-year-old — high chair and kids play corner info appreciated.',
      song: 'Gallan Mitthiyaan',
      tags: ['#WithKids', '#RoomBlockAR2027', '#ConfirmedVisit'],
      source: 'Direct Invite',
      isSeed: true,
      updatedAt: '2026-12-14T10:05:00Z'
    },
    {
      code: 'AR-2027-4890',
      name: 'Devika Joshi',
      email: 'devika.joshi@example.com',
      attendance: 'no',
      guests: 0,
      meal: 'Vegetarian',
      events: [],
      allergies: 'Welcoming a baby in February — sending blessings from Seattle!',
      song: '',
      tags: ['#SendingBlessings', '#InternationalGuest'],
      source: 'Direct Invite',
      isSeed: true,
      updatedAt: '2026-12-12T22:15:00Z'
    }
  ];

  global.WeddingData = { EVENTS, REGISTRY_ITEMS, SEED_WISHES, SEED_RSVPS, STORAGE_KEYS };
})(window);
