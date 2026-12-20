export const outfits = [
  { name: 'Violet cardigan', top: '#713483' },
  { name: 'Varsity stripes', top: '#197c72' },
  { name: 'Cherry & denim', top: '#b5364d' },
  { name: 'Cloud pajamas', top: '#819dc8' },
] as const;

export const roommate = { id: 'class-noor', sprite: 'portrait_grad', name: 'Noor' };
export const morningGreetings = [
  'Morning! I left the curtains open for you.',
  'The kettle’s still hot if you want tea.',
  'Hey, sleepyhead. Did you hear the birds outside?',
  'I think I finally figured out the radiator.',
] as const;
export const chats = [
  { topic: 'Room rules', line: 'I sleep through my own alarm, but I wake up if a pen drops. What’s your one room rule?',
    replies: [
      ['Ask before bringing people over?', 'Deal. I’ll text first. Even if it’s just someone coming up for a charger.'],
      ['Can we keep the string lights?', 'Please. The big light makes me feel like I’m in a dentist’s office.'],
    ] },
  { topic: 'Campus', line: 'I found a window table at Bobst where you can see the tops of the trees. Want me to save you a seat?',
    replies: [
      ['Yes, I’ll bring snacks.', 'Something quiet, please. I opened a bag of chips yesterday and three people turned around.'],
      ['I study better here.', 'Fair. At least here we get to pick the playlist.'],
    ] },
  { topic: 'Home', line: 'My mom sent me a picture of my empty chair at dinner. I thought I was fine until I saw it.',
    replies: [
      ['I miss home too.', 'Want to eat together tonight? We could start our own little dinner tradition.'],
      ['Want some space to call her?', 'Thanks. I’ll put my headphones in. You can stay.'],
    ] },
] as const;
