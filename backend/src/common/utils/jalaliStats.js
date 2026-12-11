import jalaali from 'jalaali-js';

// Helper: Get Persian month names for the current Jalali year
export const getJalaliMonths = () => {
  return [
    'فروردین',
    'اردیبهشت',
    'خرداد',
    'تیر',
    'مرداد',
    'شهریور',
    'مهر',
    'آبان',
    'آذر',
    'دی',
    'بهمن',
    'اسفند',
  ];
};

/**
 * Aggregates data by Persian (Jalali) month for the current Jalali year.
 * @param {import('mongoose').Model} Model - The Mongoose model to query
 * @param {Object} matchQuery - Additional match criteria (e.g., user filter)
 * @returns {Array<number>} An array of 12 numbers representing counts for each Persian month
 */
export const getJalaliMonthlyStats = async (Model, matchQuery = {}) => {
  // 1. Calculate the start of the current Jalali year in Gregorian
  const now = new Date();
  const jNow = jalaali.toJalaali(now);
  const startOfJalaliYear = jalaali.toGregorian(jNow.jy, 1, 1);
  const startDate = new Date(
    startOfJalaliYear.gy,
    startOfJalaliYear.gm - 1,
    startOfJalaliYear.gd
  );

  // 2. Fetch all valid records created since the start of the Jalali year
  // Note: We fetch the 'createdAt' field to process the Jalali conversion in JS.
  // MongoDB aggregation for custom calendars like Jalali is complex and less portable.
  // Given standard dashboard data volume, this is acceptable. For millions of rows, use a dedicated aggregation pipeline.
  const records = await Model.find({
    createdAt: { $gte: startDate },
    ...matchQuery,
  }).select('createdAt');

  // 3. Bucket records into 12 Persian months
  const monthlyData = new Array(12).fill(0);

  records.forEach((record) => {
    if (!record.createdAt) return;
    const jDate = jalaali.toJalaali(record.createdAt);
    // Jalali months are 1-indexed (1 = Farvardin). Array is 0-indexed.
    if (jDate.jm >= 1 && jDate.jm <= 12) {
      monthlyData[jDate.jm - 1]++;
    }
  });

  return monthlyData;
};
