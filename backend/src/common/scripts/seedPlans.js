import mongoose from 'mongoose';
import dotenv from 'dotenv';
import Plan from '../../modules/subscription/plan.model.js';

dotenv.config();

const plans = [
  {
    id: 'Free',
    name: 'پایه (رایگان)',
    description:
      'شروع مسیر سرگرمی شما. دسترسی محدود به محتوای منتخب برای آشنایی با کیفیت سرویس ما.',
    price: { monthly: 0, quarterly: 0, semiannual: 0, annual: 0 },
    durationConfig: { allowedMonths: [1] },
    constraints: {
      quality: '480p',
      concurrentStreams: 1,
      maxPlaylists: 2,
      maxItems: 50,
      contentAccess: ['trailers', 'iranian'],
      adsEnabled: true,
      downloadEnabled: false,
    },
    isActive: true,
  },
  {
    id: 'Silver',
    name: 'نقره‌ای (Silver)',
    description:
      'اقتصادی و کاربردی. انتخابی عالی برای تماشای نامحدود فیلم‌ها و سریال‌های ایرانی و خارجی با کیفیت مطلوب.',
    price: {
      monthly: 59000,
      quarterly: 169000,
      semiannual: 319000,
      annual: 590000,
    },
    durationConfig: { allowedMonths: [1, 3, 6, 12] },
    constraints: {
      quality: '720p',
      concurrentStreams: 1,
      maxPlaylists: 10,
      maxItems: 250,
      contentAccess: ['all', 'foreign_delayed'],
      adsEnabled: false,
      downloadEnabled: false,
    },
    bonuses: [
      { purchaseDuration: 12, rewardMonths: 1 }, // Buy 1 year, get +1 month
    ],
    isActive: true,
  },
  {
    id: 'Gold',
    name: 'طلایی (Gold)',
    description:
      'محبوب‌ترین انتخاب! کیفیت Full HD، بدون تبلیغات، به همراه امکان دانلود و تماشای همزمان روی ۲ دستگاه.',
    price: {
      monthly: 99000,
      quarterly: 279000,
      semiannual: 529000,
      annual: 990000,
    },
    durationConfig: { allowedMonths: [1, 3, 6, 12] },
    constraints: {
      quality: '1080p',
      concurrentStreams: 2,
      maxPlaylists: 100,
      maxItems: 5000,
      contentAccess: ['all', 'exclusive_dubbing', 'requests'],
      adsEnabled: false,
      downloadEnabled: true,
    },
    bonuses: [
      { purchaseDuration: 6, rewardMonths: 1 },
      { purchaseDuration: 12, rewardMonths: 3 }, // Buy 1 year, get +3 months
    ],
    isActive: true,
  },
  {
    id: 'Diamond',
    name: 'الماس (Diamond)',
    description:
      'تجربه‌ی سینمایی نهایی. کیفیت خیره‌کننده 4K HDR، صدای فراگیر، ۴ کاربر همزمان و اولویت در پشتیبانی.',
    price: {
      monthly: 169000,
      quarterly: 479000,
      semiannual: 899000,
      annual: 1690000,
    },
    durationConfig: { allowedMonths: [1, 3, 6, 12] },
    constraints: {
      quality: '4k_hdr',
      concurrentStreams: 4,
      maxPlaylists: -1, // Unlimited
      maxItems: -1,
      contentAccess: [
        'all',
        'early_access',
        'online_screening',
        'priority_support',
      ],
      adsEnabled: false,
      downloadEnabled: true,
    },
    bonuses: [
      { purchaseDuration: 6, rewardMonths: 2 },
      { purchaseDuration: 12, rewardMonths: 4 }, // Buy 1 year, get +4 months
    ],
    isActive: true,
  },
];

const seedPlans = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('🌱 Connected to DB for Plan Seeding...');

    // Upsert plans based on ID
    for (const plan of plans) {
      await Plan.findOneAndUpdate({ id: plan.id }, plan, {
        upsert: true,
        new: true,
        setDefaultsOnInsert: true,
      });
      console.log(`✅ Plan Synced: ${plan.id}`);
    }

    console.log('🎉 Plans Seeding Completed!');
    process.exit();
  } catch (error) {
    console.error('❌ Seeding Failed:', error);
    process.exit(1);
  }
};

seedPlans();
