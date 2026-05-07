const axios = require('axios');

const MSG91_BASE_URL = 'https://api.msg91.com/api/v5';

/**
 * Send an OTP via MSG91 OTP API.
 * @param {string} phone - Indian phone number (10 digits, no country code prefix needed)
 * @param {string} otp   - 6-digit OTP code
 */
async function sendOTP(phone, otp) {
  const authKey = process.env.MSG91_AUTH_KEY;
  const templateId = process.env.MSG91_OTP_TEMPLATE_ID;

  if (!authKey || !templateId) {
    console.warn('[SMS] MSG91 credentials not configured – skipping OTP send.');
    // In development, log the OTP to console
    console.log(`[DEV] OTP for ${phone}: ${otp}`);
    return { success: true, devMode: true };
  }

  // Normalise phone: MSG91 expects 91XXXXXXXXXX (country code + number)
  const normalised = phone.startsWith('91') ? phone : `91${phone}`;

  try {
    const response = await axios.post(
      `${MSG91_BASE_URL}/otp`,
      {
        template_id: templateId,
        mobile: normalised,
        otp,
      },
      {
        headers: {
          authkey: authKey,
          'Content-Type': 'application/json',
        },
        timeout: 10000,
      }
    );

    if (response.data && response.data.type === 'success') {
      return { success: true, data: response.data };
    }

    console.error('[SMS] MSG91 OTP send failed:', response.data);
    return { success: false, error: response.data };
  } catch (error) {
    console.error('[SMS] MSG91 OTP request error:', error.message);
    return { success: false, error: error.message };
  }
}

/**
 * Send a custom SMS message via MSG91 flow / transactional API.
 * @param {string} phone   - 10-digit Indian phone number
 * @param {string} message - SMS body text
 */
async function sendSMS(phone, message) {
  const authKey = process.env.MSG91_AUTH_KEY;
  const templateId = process.env.MSG91_TEMPLATE_ID;

  if (!authKey) {
    console.warn('[SMS] MSG91 credentials not configured – skipping SMS send.');
    console.log(`[DEV] SMS to ${phone}: ${message}`);
    return { success: true, devMode: true };
  }

  const normalised = phone.startsWith('91') ? phone : `91${phone}`;

  try {
    const response = await axios.post(
      `${MSG91_BASE_URL}/flow/`,
      {
        template_id: templateId,
        recipients: [
          {
            mobiles: normalised,
            var1: message,
          },
        ],
      },
      {
        headers: {
          authkey: authKey,
          'Content-Type': 'application/json',
        },
        timeout: 10000,
      }
    );

    if (response.data && response.data.type === 'success') {
      return { success: true, data: response.data };
    }

    console.error('[SMS] MSG91 SMS send failed:', response.data);
    return { success: false, error: response.data };
  } catch (error) {
    console.error('[SMS] MSG91 SMS request error:', error.message);
    return { success: false, error: error.message };
  }
}

module.exports = { sendOTP, sendSMS };
