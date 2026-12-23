export const ICEBREAKERS = [
  { tag: 'FOOD TALK', emoji: '🍜', prompt: 'What’s your go-to food spot near campus?', followup: 'Anything there I absolutely have to order?' },
  { tag: 'CAMPUS PICKS', emoji: '🌮', prompt: 'Best bite on campus. What’s your pick?', followup: 'Would you get it after a workout?' },
  { tag: 'OFF CAMPUS', emoji: '🍕', prompt: 'If we grabbed food after this, where would we go?', followup: 'Bonus points if it’s student-budget friendly.' },
  { tag: 'MUSIC', emoji: '🎧', prompt: 'What song gets you through your last set?', followup: 'We could trade one song for our playlists.' },
  { tag: 'FIRST WORKOUT', emoji: '👋', prompt: 'What would make today a good workout for you?', followup: 'Want to start with something we both know?' },
  { tag: 'CAMPUS LIFE', emoji: '☕', prompt: 'Where’s your favorite place to decompress after class?', followup: 'Quiet corner or somewhere with people?' },
  { tag: 'CAMPUS LIFE', emoji: '🎒', prompt: 'What would you tell someone in their first week at Southern Miss?', followup: 'What did you have to figure out the hard way?' },
  { tag: 'FOOD TALK', emoji: '🥤', prompt: 'What’s your favorite post-workout snack?', followup: 'Do you make it yourself or buy it somewhere?' },
  { tag: 'HATTIESBURG', emoji: '🗺️', prompt: 'How would you spend a free Saturday in Hattiesburg?', followup: 'What would be your first stop?' },
  { tag: 'HATTIESBURG', emoji: '💸', prompt: 'What’s your favorite thing to do around town for under $10?', followup: 'Is it better with friends or solo?' },
  { tag: 'STUDY BREAK', emoji: '📚', prompt: 'What’s one class that surprised you in a good way?', followup: 'Would you recommend it to someone outside your major?' },
  { tag: 'STUDY BREAK', emoji: '🧠', prompt: 'What’s something from your major that everyone should know?', followup: 'What got you interested in it?' },
  { tag: 'MOVEMENT', emoji: '🚲', prompt: 'If you could try a new activity together, what would you pick?', followup: 'Would you rather take a class or learn as you go?' },
  { tag: 'MOVEMENT', emoji: '👟', prompt: 'What kind of workout feels like fun to you?', followup: 'Has that changed since you started working out?' },
  { tag: 'WORKOUT STYLE', emoji: '🎯', prompt: 'Quiet focus or a running commentary between sets?', followup: 'What helps you feel comfortable with a new partner?' },
  { tag: 'ACCOUNTABILITY', emoji: '🤝', prompt: 'What kind of nudge actually helps on a busy day?', followup: 'Would you prefer a quick reminder or an invite to go together?' },
  { tag: 'SMALL WINS', emoji: '🌟', prompt: 'What’s a small win you’ve had this week?', followup: 'What helped you make it happen?' },
  { tag: 'WEEKEND', emoji: '🏀', prompt: 'Which campus event would you take an out-of-town friend to?', followup: 'What makes it worth going to?' },
  { tag: 'OFF THE CLOCK', emoji: '🎨', prompt: 'What’s a hobby you’d try if you had one extra hour a week?', followup: 'Who would you want to teach you the basics?' },
  { tag: 'FOOD TALK', emoji: '🌶️', prompt: 'What’s a food opinion you’d happily defend?', followup: 'Where would you take me to prove your point?' },
  { tag: 'WIND DOWN', emoji: '🌿', prompt: 'What does a good rest day look like for you?', followup: 'Is there anything you make time for even during finals?' },
  { tag: 'LOCAL FAVORITES', emoji: '🍩', prompt: 'Where would you go for a study break and a treat?', followup: 'What do you always order there?' },
  { tag: 'GETTING STARTED', emoji: '💪', prompt: 'What’s one gym thing you wish someone had shown you sooner?', followup: 'Is there anything you’d like to learn together?' },
  { tag: 'BETWEEN SETS', emoji: '🎬', prompt: 'What show, movie, or podcast have you been telling people about?', followup: 'What would you say to someone deciding whether to start it?' },
];

export function randomIcebreaker(excluding: number) {
  const index = Math.floor(Math.random() * (ICEBREAKERS.length - 1));
  return index >= excluding ? index + 1 : index;
}
