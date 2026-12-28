import { Request, Response, NextFunction } from 'express';
import { RedisService } from '../services/redis.service';

/**
 * Creates a rate limiting middleware using Redis.
 * @param maxRequests Maximum number of requests allowed in the window
 * @param windowSeconds The time window in seconds
 * @param keyPrefix A prefix for the Redis key to separate different limits
 * @param keyGenerator A function that takes the request and returns the unique key (e.g., IP, email)
 */
export const rateLimit = (
  maxRequests: number,
  windowSeconds: number,
  keyPrefix: string,
  keyGenerator: (req: Request) => string | undefined
) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const uniqueIdentifier = keyGenerator(req);
      if (!uniqueIdentifier) {
        return next(); 
      }

      const key = `${keyPrefix}:${uniqueIdentifier}`;
      const count = await RedisService.incrementRateLimit(key, windowSeconds);

      res.setHeader('X-RateLimit-Limit', maxRequests);
      res.setHeader('X-RateLimit-Remaining', Math.max(0, maxRequests - count));

      if (count > maxRequests) {
        return res.status(429).json({ error: 'Too Many Requests. Please try again later.' });
      }

      next();
    } catch (error) {
      // A Redis outage is already absorbed by RedisService's in-memory fallback, so
      // getting here means something unexpected broke. These limiters guard login,
      // OTP and consent, so refuse the request instead of letting it skip the limit.
      console.error('Rate limit error:', error);
      return res.status(503).json({ error: 'Service temporarily unavailable. Please try again.' });
    }
  };
};
