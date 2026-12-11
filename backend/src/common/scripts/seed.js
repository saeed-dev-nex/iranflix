import mongoose from 'mongoose';
import dotenv from 'dotenv';
import User from '../../modules/auth/user.model.js'; // مسیر دقیق مدل کاربر

// 1. Load Env Vars
dotenv.config();

// 2. Connect to DB
const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('🌱 MongoDB Connected for Seeding...');
  } catch (error) {
    console.error('❌ DB Connection Failed:', error.message);
    process.exit(1);
  }
};

// 3. Seed Logic
const seedSuperAdmin = async () => {
  const adminEmail = process.env.SUPERADMIN_EMAIL;
  const adminPassword = process.env.SUPERADMIN_PASSWORD;

  if (!adminEmail || !adminPassword) {
    console.error(
      'SUPERADMIN_EMAIL and SUPERADMIN_PASSWORD must be set before creating the initial administrator.'
    );
    process.exit(1);
  }

  await connectDB();

  try {
    // Check if SuperAdmin already exists
    const existingAdmin = await User.findOne({
      email: adminEmail,
    });

    if (existingAdmin) {
      console.log('⚠️ Super Admin already exists. No changes made.');
      process.exit();
    }

    // Create Super Admin
    // نکته: پسورد به صورت خودکار توسط userSchema.pre('save') هش می‌شود
    await User.create({
      username: process.env.SUPERADMIN_USERNAME || 'superAdmin',
      email: adminEmail,
      password: adminPassword,
      role: 'superadmin',
      status: 'active',
      permissions: ['*'], // دسترسی کامل (هرچند رول سوپرادمین خودش کافی است)
      avatar:
        'https://ui-avatars.com/api/?name=Super+Admin&background=0D8ABC&color=fff',
    });

    console.log('✅ Super Admin Created Successfully!');
    console.log(`Admin email: ${adminEmail}`);

    process.exit();
  } catch (error) {
    console.error('❌ Seeding Failed:', error);
    process.exit(1);
  }
};

// Run the function
seedSuperAdmin();
