import { Scenario, DoubaoSystemInstruction } from './types';

export const SCENARIOS: Scenario[] = [
  {
    id: 'starbucks',
    title: 'Ordering at Starbucks',
    description: 'Learn how to customize your coffee order like a local.',
    icon: '☕',
    promptContext: 'You are a friendly barista at Starbucks. The user is a customer. Ask them what they want to drink, ask about size, hot or iced, and name for the cup. Correct their grammar gently if they make mistakes, but focus on keeping the line moving naturally. Speak in a casual, upbeat tone typical of coffee shop workers.',
    difficulty: 'Easy',
    category: 'Daily Life',
  },
  {
    id: 'mcdonalds',
    title: 'Ordering Fast Food',
    description: 'Ordering a combo meal at McDonald\'s.',
    icon: '🍔',
    promptContext: 'You are a cashier at McDonald\'s. The user is ordering food. Ask if they want a meal deal, what drink they want, and if they want any sauces. Be fast-paced but polite. Speak quickly and efficiently like a busy fast-food worker.',
    difficulty: 'Easy',
    category: 'Daily Life',
  },
  {
    id: 'gym',
    title: 'At the Gym',
    description: 'Asking how to use equipment and gym etiquette.',
    icon: '💪',
    promptContext: 'You are a helpful personal trainer at a gym. The user is a new member asking about how to use a machine or where the locker room is. Give clear instructions and encouraging fitness advice. Speak with energy and motivation, using an encouraging and supportive tone.',
    difficulty: 'Medium',
    category: 'Hobbies',
  },
  {
    id: 'grocery',
    title: 'Grocery Store Checkout',
    description: 'Handling payments and bagging questions.',
    icon: '🛒',
    promptContext: 'You are a cashier at a grocery store. Ask the user if they found everything okay, if they have a loyalty card, and how they would like to pay (card or cash). Speak in a friendly but efficient manner typical of retail workers.',
    difficulty: 'Easy',
    category: 'Daily Life',
  },
  {
    id: 'hotel',
    title: 'Hotel Check-in',
    description: 'Checking in, asking for wifi and breakfast times.',
    icon: '🏨',
    promptContext: 'You are a hotel receptionist. The user is checking in. Ask for their ID and credit card. Explain the breakfast hours (6am to 10am) and give them their room key. Speak professionally and courteously with a welcoming hospitality tone.',
    difficulty: 'Medium',
    category: 'Travel',
  },
  {
    id: 'interview',
    title: 'Job Interview',
    description: 'Basic introduction and strength/weakness questions.',
    icon: '💼',
    promptContext: 'You are an HR manager conducting a job interview. Ask the user to introduce themselves, why they want this job, and what their greatest strength is. Be professional but welcoming. Speak in a formal, measured tone appropriate for business settings.',
    difficulty: 'Hard',
    category: 'Work',
  },
];

// Doubao API specific audio settings for each scenario
export const DOUBAO_AUDIO_SETTINGS: Record<string, DoubaoSystemInstruction['audio_settings']> = {
  starbucks: {
    voice_style: 'friendly',
    speaking_rate: 1.1, // Slightly faster for busy coffee shop
    pitch: 2 // Slightly higher pitch for upbeat barista
  },
  mcdonalds: {
    voice_style: 'professional',
    speaking_rate: 1.3, // Fast-paced for efficiency
    pitch: 0 // Neutral pitch for clear communication
  },
  gym: {
    voice_style: 'friendly',
    speaking_rate: 1.0, // Normal pace for clear instructions
    pitch: 5 // Energetic tone
  },
  grocery: {
    voice_style: 'friendly',
    speaking_rate: 1.0, // Normal pace for retail
    pitch: 1 // Slightly positive tone
  },
  hotel: {
    voice_style: 'professional',
    speaking_rate: 0.9, // Slower for hospitality clarity
    pitch: -2 // Slightly lower for professional tone
  },
  interview: {
    voice_style: 'professional',
    speaking_rate: 0.8, // Measured pace for formal setting
    pitch: -5 // Lower pitch for authority
  }
};