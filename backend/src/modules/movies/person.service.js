import Person from './models/person.model.js';
import aiService from '../../common/services/ai.service.js';
import { getIO } from '../../common/services/socket.service.js';
import logger from '../../common/utils/logger.js';

// Rate Limit Configuration: 15 requests per minute
// 60 seconds / 15 requests = 4 seconds per request
const RATE_LIMIT_DELAY_MS = 4000;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

class PersonService {
  /**
   * Bulk translate a list of persons with rate limiting (Background Job)
   * @param {string[]} personIds - Array of Person IDs to process
   * @param {string} sourceName - Name of the movie/series for logging
   */
  async bulkTranslatePeople(personIds, sourceName) {
    logger.info(
      `🚀 Starting background translation for ${personIds.length} people in "${sourceName}"...`
    );

    let processedCount = 0;
    let errorCount = 0;
    const total = personIds.length;

    try {
      const io = getIO();
      io.to('admins').emit('translation_start', { total });
    } catch (e) {
      logger.warn('Socket not initialized, skipping emit');
    }

    for (const [index, personId] of personIds.entries()) {
      try {
        const person = await Person.findById(personId);
        if (!person) continue;

        let hasUpdates = false;
        let apiCallsMade = 0;

        // 1. Check Name Translation
        // Heuristic: If name is English/ASCII, assume it needs Persian Name
        // Standard: name = Persian, original_name = English
        const isEnglishName = /^[A-Za-z0-9\s\.\-]+$/.test(person.name);

        if (isEnglishName) {
          // Backup original name if missing
          if (!person.original_name) {
            person.original_name = person.name;
            hasUpdates = true;
          }

          // Call AI
          const persianName = await aiService.generatePersianName(person.name);
          apiCallsMade++;
          await sleep(RATE_LIMIT_DELAY_MS); // Rate Limit

          if (persianName && persianName !== person.name) {
            person.name = persianName;
            hasUpdates = true;
          }
        }

        // 2. Check Biography Translation
        if (person.biography && /^[A-Za-z]/.test(person.biography)) {
          // Call AI
          const persianBio = await aiService.translateToPersian(
            person.biography
          );
          apiCallsMade++;
          await sleep(RATE_LIMIT_DELAY_MS); // Rate Limit

          if (persianBio && persianBio !== person.biography) {
            person.biography = persianBio;
            hasUpdates = true;
          }
        }

        if (hasUpdates) {
          await person.save();
          processedCount++;
        }

        const currentProgress = index + 1;
        // Emit progress every item or every few items to reduce traffic
        try {
          const io = getIO();
          io.to('admins').emit('translation_progress', { current: currentProgress, total });
        } catch (e) {
          /* ignore */
        }

        // Optional log every 5 people
        if (processedCount > 0 && processedCount % 5 === 0) {
          logger.info(
            `... Translated ${processedCount} people so far for "${sourceName}"`
          );
        }
      } catch (err) {
        logger.error(`❌ Error translating person ${personId}:`, err.message);
        errorCount++;
      }
    }

    try {
      const io = getIO();
      io.to('admins').emit('translation_complete', {
        total,
        processed: processedCount,
        errors: errorCount,
      });
    } catch (e) {
      /* ignore */
    }

    logger.info(
      `✅ Finished background translation for "${sourceName}". Processed: ${processedCount}. Errors: ${errorCount}.`
    );
  }
}

export default new PersonService();
