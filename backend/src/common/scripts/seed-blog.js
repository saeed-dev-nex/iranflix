import mongoose from 'mongoose';
import dotenv from 'dotenv';
import Blog from '../../modules/blog/blog.model.js';
import User from '../../modules/auth/user.model.js';

dotenv.config();

const samplePosts = [
  {
    title: "نقد و بررسی فیلم اوپنهایمر: شاهکار نولان",
    content: "<p>کریستوفر نولان بار دیگر با فیلم اوپنهایمر ثابت کرد که استاد سینمای مدرن است. این فیلم با بازی درخشان کیلین مورفی...</p>",
    excerpt: "نگاهی عمیق به جدیدترین اثر کریستوفر نولان و بازی خیره‌کننده کیلین مورفی در نقش پدر بمب اتم.",
    image: "https://image.tmdb.org/t/p/original/8rpDcsfLJypbO6vREc0547OTqEv.jpg",
    category: "نقد فیلم",
    tags: ["نولان", "اوپنهایمر", "سینما", "نقد"],
    isFeatured: true,
    isSpecial: true,
    type: "standard"
  },
  {
    title: "۱۰ سریال برتر سال ۲۰۲۳ که نباید از دست بدهید",
    content: "<p>سال ۲۰۲۳ سالی پربار برای طرفداران سریال بود. از آخرین بازمانده تا وراثت...</p>",
    excerpt: "معرفی بهترین سریال‌های سال ۲۰۲۳ که حتما باید در لیست تماشای خود قرار دهید.",
    image: "https://image.tmdb.org/t/p/original/u3bZgnGQ9T01sWNhyhoK9qaHCf3.jpg",
    category: "معرفی سریال",
    tags: ["سریال", "۲۰۲۳", "برترین‌ها"],
    isFeatured: true,
    type: "standard"
  },
  {
    title: "تریلر جدید فیلم تل‌ماسه: بخش دوم منتشر شد",
    content: "<p>کمپانی برادران وارنر دومین تریلر رسمی از فیلم مورد انتظار تل‌ماسه: بخش دوم را منتشر کرد...</p>",
    excerpt: "تماشای تریلر جدید و حماسی فیلم Dune: Part Two با زیرنویس فارسی.",
    image: "https://image.tmdb.org/t/p/original/xOMo8BRK7PfcJv9JCnx7s5hj0PX.jpg",
    category: "اخبار سینما",
    tags: ["تل‌ماسه", "تریلر", "اخبار"],
    isBreaking: true,
    type: "video",
    videoUrl: "https://www.youtube.com/watch?v=Way9Dexny3w",
    duration: "02:45"
  },
  {
    title: "آینده دنیای سینمایی مارول چه خواهد شد؟",
    content: "<p>با شکست‌های اخیر فیلم‌های مارول در گیشه، کوین فایگی چه نقشه‌ای برای آینده دارد؟...</p>",
    excerpt: "تحلیل وضعیت فعلی MCU و پیش‌بینی آینده ابرقهرمانان مارول.",
    image: "https://image.tmdb.org/t/p/original/yF1eOkaYvwiORauRCPWznV9xVvi.jpg",
    category: "تحلیل",
    tags: ["مارول", "MCU", "ابرقهرمان"],
    isFeatured: true,
    type: "standard"
  },
  {
    title: "مصاحبه اختصاصی با مارتین اسکورسیزی",
    content: "<p>در این مصاحبه اختصاصی، مارتین اسکورسیزی درباره فیلم قاتلان ماه گل و آینده سینما صحبت می‌کند...</p>",
    excerpt: "گفتگوی جذاب با کارگردان افسانه‌ای سینما درباره آخرین اثرش.",
    image: "https://image.tmdb.org/t/p/original/kXfqcdQKsToO0OUXHcrrNCHDBzO.jpg",
    category: "مصاحبه",
    tags: ["اسکورسیزی", "مصاحبه", "کارگردان"],
    isSpecial: true,
    type: "standard"
  },
  {
    title: "پشت صحنه فیلم ماموریت غیرممکن: روزشمار مرگ",
    content: "<p>تام کروز چگونه خطرناک‌ترین بدلکاری‌های تاریخ سینما را انجام می‌دهد؟...</p>",
    excerpt: "ویدیو جذاب از پشت صحنه فیلم جدید ماموریت غیرممکن و بدلکاری‌های تام کروز.",
    image: "https://image.tmdb.org/t/p/original/NNxYkU70HPurnNCSiCjYAmacwm.jpg",
    category: "پشت صحنه",
    tags: ["تام کروز", "اکشن", "پشت صحنه"],
    type: "video",
    videoUrl: "https://www.youtube.com/watch?v=avz06PDqDbM",
    duration: "10:25"
  },
  {
    title: "بررسی بازیگران فیلم باربی",
    content: "<p>مارگو رابی و رایان گاسلینگ چگونه برای نقش‌های باربی و کن انتخاب شدند؟...</p>",
    excerpt: "نگاهی به تیم بازیگری فیلم پرفروش باربی و حواشی آن.",
    image: "https://image.tmdb.org/t/p/original/iuFNMS8U5cb6xfzi51Dbkovj7vM.jpg",
    category: "اخبار سینما",
    tags: ["باربی", "بازیگران", "هالیوود"],
    type: "standard"
  },
  {
    title: "پایان‌بندی سریال Succession توضیح داده شد",
    content: "<p>چرا شیوا روی آن تصمیم جنجالی را گرفت؟ تحلیل کامل قسمت آخر وراثت...</p>",
    excerpt: "تحلیل و بررسی دقیق پایان‌بندی یکی از بهترین سریال‌های تاریخ تلویزیون.",
    image: "https://image.tmdb.org/t/p/original/70YdbMELM4b8x8VXjlubymb2bQ0.jpg",
    category: "نقد سریال",
    tags: ["وراثت", "HBO", "سریال"],
    views: 1500,
    type: "standard"
  },
  {
    title: "بهترین فیلم‌های ترسناک ۲۰۲۳",
    content: "<p>اگر به ژانر وحشت علاقه دارید، این لیست را از دست ندهید...</p>",
    excerpt: "معرفی ترسناک‌ترین فیلم‌های سال ۲۰۲۳ برای طرفداران ژانر وحشت.",
    image: "https://image.tmdb.org/t/p/original/5gKKSoD3I7VOdSSWtO0tZjKgEdb.jpg",
    category: "معرفی فیلم",
    tags: ["ترسناک", "وحشت", "۲۰۲۳"],
    type: "standard"
  },
  {
    title: "۱۰ حقیقت جالب درباره اینسپشن",
    content: "<p>آیا می‌دانستید که کریستوفر نولان ۱۰ سال روی فیلمنامه اینسپشن کار کرده است؟...</p>",
    excerpt: "حقایق ناگفته و جذاب درباره فیلم تلقین که شاید ندانید.",
    image: "https://image.tmdb.org/t/p/original/8ZTVqvKDQ8emSGUEMjsS4yHAwrp.jpg",
    category: "دانستنی‌ها",
    tags: ["نولان", "اینسپشن", "حقایق"],
    type: "video",
    videoUrl: "https://www.youtube.com/watch?v=YoHD9XEInc0",
    duration: "08:12"
  },
  {
    title: "بررسی جلوه‌های ویژه آواتار ۲",
    content: "<p>جیمز کامرون چگونه دنیای زیر آب پاندورا را خلق کرد؟...</p>",
    excerpt: "تحلیل تکنولوژی‌های انقلابی استفاده شده در فیلم آواتار: راه آب.",
    image: "https://image.tmdb.org/t/p/original/t6HIqrRAclMCA60NsSmeqe9RmNV.jpg",
    category: "تکنولوژی",
    tags: ["آواتار", "جلوه‌های ویژه", "جیمز کامرون"],
    type: "video",
    videoUrl: "https://www.youtube.com/watch?v=d9My665987w",
    duration: "15:30"
  },
  {
    title: "مصاحبه با کیلین مورفی",
    content: "<p>کیلین مورفی از تجربه همکاری با نولان و چالش‌های نقش اوپنهایمر می‌گوید...</p>",
    excerpt: "گفتگوی اختصاصی با بازیگر نقش اوپنهایمر.",
    image: "https://image.tmdb.org/t/p/original/fie386h8xa3PO92PKu8LEpjrRHI.jpg",
    category: "مصاحبه",
    tags: ["کیلین مورفی", "مصاحبه"],
    type: "video",
    videoUrl: "https://www.youtube.com/watch?v=uYPbbksJxIg",
    duration: "12:00"
  },
  {
    title: "تاریخ اکران فیلم‌های آینده دی‌سی",
    content: "<p>لیست کامل فیلم‌های آینده دنیای سینمایی دی‌سی به رهبری جیمز گان...</p>",
    excerpt: "برنامه زمانی اکران فیلم‌های جدید DC Universe.",
    image: "https://image.tmdb.org/t/p/original/c6Splshb8lb2nc9DDDsoCxBaYDH.jpg",
    category: "اخبار سینما",
    tags: ["DC", "بتمن", "سوپرمن"],
    isBreaking: true,
    type: "standard"
  },
  {
    title: "نقد فیلم قاتلان ماه گل",
    content: "<p>جدیدترین اثر اسکورسیزی یک شاهکار جنایی و تاریخی است...</p>",
    excerpt: "نقد و بررسی کامل فیلم Killers of the Flower Moon.",
    image: "https://image.tmdb.org/t/p/original/vI3aUGTuRRdM7J78KJeQU27VIhC.jpg",
    category: "نقد فیلم",
    tags: ["اسکورسیزی", "دی‌کاپریو", "نقد"],
    isFeatured: true,
    type: "standard"
  },
  {
    title: "آیا هنری کویل به نقش سوپرمن بازمی‌گردد؟",
    content: "<p>شایعات زیادی درباره بازگشت هنری کویل به نقش مرد فولادی شنیده می‌شود...</p>",
    excerpt: "بررسی آخرین اخبار و شایعات درباره آینده سوپرمن.",
    image: "https://image.tmdb.org/t/p/original/xeItgLK9p44a9SOdyafjUBSt5GO.jpg",
    category: "شایعات",
    tags: ["سوپرمن", "هنری کویل", "DC"],
    isBreaking: true,
    type: "standard"
  },
  {
    title: "بهترین انیمیشن‌های سال ۲۰۲۳",
    content: "<p>از مرد عنکبوتی تا لاک‌پشت‌های نینجا، امسال سال خوبی برای انیمیشن بود...</p>",
    excerpt: "معرفی برترین انیمیشن‌های اکران شده در سال ۲۰۲۳.",
    image: "https://image.tmdb.org/t/p/original/4HodYYKEIsGOdinkGi2Ucz6X9i0.jpg",
    category: "انیمیشن",
    tags: ["انیمیشن", "کارتون", "۲۰۲۳"],
    type: "standard"
  },
  {
    title: "سریال لست آف آس: وفاداری به بازی یا تغییر؟",
    content: "<p>سریال لست آف آس چقدر به داستان بازی اصلی وفادار بوده است؟...</p>",
    excerpt: "مقایسه سریال The Last of Us با بازی ویدیویی آن.",
    image: "https://image.tmdb.org/t/p/original/uDgy6hyPd82kOHh6I95FLtLnj6p.jpg",
    category: "نقد سریال",
    tags: ["لست آف آس", "بازی", "سریال"],
    type: "standard"
  },
  {
    title: "معرفی فیلم‌های جشنواره کن ۲۰۲۴",
    content: "<p>لیست فیلم‌های حاضر در بخش مسابقه جشنواره کن امسال اعلام شد...</p>",
    excerpt: "نگاهی به مهم‌ترین فیلم‌های جشنواره کن امسال.",
    image: "https://image.tmdb.org/t/p/original/k1KrbaCMACQiq7EA0Yhw3bdzMv7.jpg",
    category: "جشنواره‌ها",
    tags: ["کن", "جشنواره", "سینما"],
    type: "standard"
  },
  {
    title: "چرا فیلم‌های ابرقهرمانی دیگر نمی‌فروشند؟",
    content: "<p>تحلیلی بر کاهش فروش فیلم‌های ابرقهرمانی در سال‌های اخیر...</p>",
    excerpt: "بررسی دلایل افت محبوبیت ژانر ابرقهرمانی در سینما.",
    image: "https://image.tmdb.org/t/p/original/nLBRD7UPR6GjmWQp6ASAfCTaWKX.jpg",
    category: "تحلیل",
    tags: ["باکس آفیس", "ابرقهرمان", "سینما"],
    views: 2000,
    type: "standard"
  },
  {
    title: "بیوگرافی کریستوفر نولان",
    content: "<p>زندگی‌نامه کامل کریستوفر نولان، از آغاز تا امروز...</p>",
    excerpt: "مروری بر زندگی و آثار یکی از بزرگترین کارگردانان تاریخ سینما.",
    image: "https://image.tmdb.org/t/p/original/r7e1EZuSl92ra5j9gskYcOfJ0rU.jpg",
    category: "بیوگرافی",
    tags: ["نولان", "بیوگرافی", "کارگردان"],
    type: "standard"
  }
];

const seedBlog = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('🌱 MongoDB Connected for Blog Seeding...');

    const admin = await User.findOne({ role: 'superadmin' });
    if (!admin) {
      console.error('❌ Superadmin not found. Please run seed.js first.');
      process.exit(1);
    }

    // Clear existing blogs (optional, maybe dangerous in prod but ok for dev)
    await Blog.deleteMany({});
    console.log('🗑️ Cleared existing blog posts.');

    const postsWithAuthor = samplePosts.map(post => ({
      ...post,
      author: admin._id,
      views: post.views || Math.floor(Math.random() * 1000)
    }));

    // Use create() inside a loop to trigger pre('save') middleware for slug generation
    for (const post of postsWithAuthor) {
      await Blog.create(post);
    }
    console.log(`✅ Successfully seeded ${postsWithAuthor.length} blog posts!`);

    process.exit();
  } catch (error) {
    console.error('❌ Blog Seeding Failed:', error);
    process.exit(1);
  }
};

seedBlog();
