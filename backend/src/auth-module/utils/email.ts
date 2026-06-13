import { Resend } from 'resend';
import { EmailTemplate } from '../../models/EmailTemplate';

let resendInstance: Resend | null = null;

const getResendClient = (): Resend | null => {
  if (resendInstance) return resendInstance;
  const resendApiKey = process.env.RESEND_API_KEY;
  if (!resendApiKey) {
    return null;
  }
  resendInstance = new Resend(resendApiKey);
  return resendInstance;
};

/**
 * Sends a dynamically rendered HTML email from a stored template
 * @param to - Recipient email address
 * @param templateName - Name of the template in MongoDB
 * @param placeholders - Key-value map of template placeholders (e.g. { name: 'Umang', otpCode: '123456' })
 */
export const sendTemplatedEmail = async (
  to: string,
  templateName: string,
  placeholders: Record<string, string>
): Promise<any> => {
  const resend = getResendClient();
  const fromEmail = process.env.RESEND_FROM_EMAIL || 'onboarding@resend.dev';

  if (!resend) {
    console.warn(`[MOCK EMAIL] Resend is not configured. Would send "${templateName}" to ${to} with placeholders:`, placeholders);
    return { id: 'mock-id' };
  }

  // Find template in MongoDB
  const template = await EmailTemplate.findOne({ name: templateName });
  if (!template) {
    throw new Error(`Email template "${templateName}" not found in database.`);
  }

  // Helper to replace all {{placeholder}} instances
  const renderString = (str: string, vars: Record<string, string>): string => {
    let rendered = str;
    for (const [key, value] of Object.entries(vars)) {
      // Escape special regex characters in the placeholder key
      const regexKey = key.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&');
      const regex = new RegExp(`{{\\s*${regexKey}\\s*}}`, 'g');
      rendered = rendered.replace(regex, value);
    }
    return rendered;
  };

  // Render subject, html body, and text body
  const subject = renderString(template.subject, placeholders);
  const html = renderString(template.bodyHtml, placeholders);
  const text = renderString(template.bodyText, placeholders);

  try {
    const data = await resend.emails.send({
      from: fromEmail,
      to,
      subject,
      html,
      text,
    });

    if (data.error) {
      console.error(`Resend failed to send email:`, data.error);
      throw new Error(`Resend Error: ${data.error.message}`);
    }

    return data;
  } catch (error) {
    console.error('Error sending templated email via Resend:', error);
    throw error;
  }
};
