const en = (...names) => names.map((n) => ({ en: n }));

module.exports = {
  software: en('Wilcom E4.2', 'Wilcom 2006', 'Wilcom EmbroideryStudio', 'Emcad', 'Pulse Tajima DG/ML', 'Hatch', 'CorelDRAW', 'Adobe Photoshop', 'Adobe Illustrator'),
  skill: en(
    'Multi-head machine',
    'Single-head machine',
    'Thread setting',
    'Frame loading',
    'Quality check',
    'Hand embroidery',
    'Aari',
    'Zardosi',
    'Sequence',
    'Mirror work',
    'Cutwork',
    'Design punching',
    'Digitizing',
    'Hand sketching',
  ),
  product: [
    { en: 'Saree', hi: 'साड़ी', gu: 'સાડી' },
    { en: 'Lehenga', hi: 'लहंगा', gu: 'લહેંગા' },
    { en: 'Suit / Dress', hi: 'सूट / ड्रेस', gu: 'સૂટ / ડ્રેસ' },
    { en: 'Blouse', hi: 'ब्लाउज़', gu: 'બ્લાઉઝ' },
    { en: 'Dupatta', hi: 'दुपट्टा', gu: 'દુપટ્ટો' },
    { en: 'Kurti', hi: 'कुर्ती', gu: 'કુર્તી' },
    { en: 'Bridal wear', hi: 'ब्राइडल वियर', gu: 'બ્રાઇડલ વેર' },
    { en: 'Home textiles', hi: 'होम टेक्सटाइल', gu: 'હોમ ટેક્સટાઇલ' },
  ],
  education: [
    { en: 'No requirement', hi: 'कोई ज़रूरत नहीं', gu: 'કોઈ જરૂર નથી' },
    { en: '8th pass', hi: '8वीं पास', gu: '8 પાસ' },
    { en: '10th pass', hi: '10वीं पास', gu: '10 પાસ' },
    { en: '12th pass', hi: '12वीं पास', gu: '12 પાસ' },
    { en: 'Diploma', hi: 'डिप्लोमा', gu: 'ડિપ્લોમા' },
    { en: 'Graduate', hi: 'स्नातक', gu: 'સ્નાતક' },
  ],
};
