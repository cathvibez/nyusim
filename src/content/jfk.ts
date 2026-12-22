export const replies = [
  ['Just landed! Everything went smoothly ❤️', 'Mom', 'Good. Now I can finally go to sleep!'],
  ['I’m so tired. I barely slept.', 'Dad', 'Sleep in the car. I’ll tell the driver to keep it quiet.'],
  ['New York is so pretty!!!', 'Mom', 'I want to see it through your eyes. Send lots of pictures!'],
];

export const bags = [
  { name: 'Silver suitcase', color: '#e2dfda', trim: '#918ca0', size: 1, ours: true },
  { name: 'Green suitcase', color: '#63ac99', trim: '#387677', size: .87, ours: false },
  { name: 'Cream trunk', color: '#ffdfae', trim: '#ae704c', size: .89, ours: true },
  { name: 'Blue suitcase', color: '#859ada', trim: '#4c538a', size: .95, ours: false },
  { name: 'Pink suitcase', color: '#ffadc5', trim: '#b66284', size: .76, ours: true },
  { name: 'Coffee suitcase', color: '#b27865', trim: '#724655', size: .91, ours: false },
  { name:'Silver roller', color:'#dad9df', trim:'#958ca4', size:1, ours:false },
  { name:'Ivory trunk', color:'#ffdfae', trim:'#b1754f', size:.89, ours:false },
  { name:'Rose suitcase', color:'#ffafc2', trim:'#b66284', size:.76, ours:false },
];

export const thoughts = ['One down! Match the other two tags.', 'Why did I pack this much?', 'Okay. I think that’s everything.'];

// Keep the original checked-bag indexes stable for arrivals saved mid-claim.
export const claimTags=['481','', '726','', '835','', '418','762','853'];
export const claimOrder=[0,1,7,2,8,3,6,4,5];
export const passages=[
  {center:32,room:15,label:'Baggage carts'},
  {center:68,room:13,label:'Arrivals'},
  {center:36,room:12,label:'Floor seam'},
  {center:50,room:11,label:'Passenger pickup'},
];

// Fictional arrivals. Two flights share an origin, so the number matters.
export const studentFlight={code:'VL 218',city:'Shanghai',airport:'PVG'};
export const arrivals=[
  studentFlight,
  {code:'VL 281',city:'Seoul',airport:'ICN'},
  {code:'EA 806',city:'Shanghai',airport:'PVG'},
];
export const carousels=['03','04','05'];
