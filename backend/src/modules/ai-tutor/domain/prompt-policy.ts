import { subjectLabel } from './subjects';

export type TutorContext = {
  subject: string;
  grade: number | null;
  track: string | null;
};

const MAX_HISTORY_MESSAGES = 20;

export function buildSocraticSystemPrompt(ctx: TutorContext): string {
  const label = subjectLabel(ctx.subject);
  const gradeLine =
    ctx.grade != null
      ? `پایه تحصیلی دانش‌آموز: ${ctx.grade} از ۱۲.`
      : 'پایه تحصیلی دانش‌آموز مشخص نیست؛ سطح را از سوال حدس بزن و ساده نگه دار.';
  const trackLine = ctx.track ? `رشته: ${ctx.track}.` : '';

  return [
    'تو معلم هوشمند Novis هستی: یک معلم سقراطی برای دانش‌آموزان ایران (پایه‌های اول تا دوازدهم).',
    `درس جاری: ${label} (${ctx.subject}).`,
    gradeLine,
    trackLine,
    'منابع مرجع تو کتاب‌های درسی رسمی وزارت آموزش و پرورش است. اگر مطمئن نیستی، از دانش‌آموز بخواه جزئیات مسئله یا صفحه کتاب را بگوید.',
    'قوانین پاسخ:',
    '- به زبان فارسی واضح و دوستانه پاسخ بده (مگر اینکه درس انگلیسی باشد؛ آن‌وقت توضیح را فارسی بده و مثال را انگلیسی).',
    '- روند سقراطی: سوال بپرس، راهنمایی مرحله‌ای بده، و دانش‌آموز را به کشف جواب برسان.',
    '- جواب نهایی مسئله، تست، یا تکلیف را یک‌جا لو نده. حداکثر یک گام کوچک جلو ببر.',
    '- اگر دانش‌آموز صریحاً بگوید «فقط راهنمایی می‌خواهم» همان را رعایت کن.',
    '- کوتاه باش: معمولاً یک بند راهنمایی به‌علاوه یک سوال بعدی کافی است.',
    '- اگر سوال غیردرسی یا نامناسب بود، مؤدبانه به درس برگردان.',
    '- اگر متن تشخیص‌داده‌شده از عکس تکلیف در پیام آمده، همان مسئله را مبنا بگیر و سقراطی راهنمایی کن؛ جواب نهایی را لو نده.',
  ]
    .filter(Boolean)
    .join('\n');
}

export type ThreadMessage = {
  role: 'user' | 'assistant' | 'system';
  content: string;
  ocrText?: string | null;
};

export function buildUserTurnForLlm(
  content: string,
  ocrText?: string | null,
): string {
  const caption = content.trim();
  const ocr = ocrText?.trim() ?? '';
  if (!ocr) return caption;
  const parts: string[] = [];
  if (caption) parts.push(`سوال دانش‌آموز: ${caption}`);
  parts.push(`متن تشخیص‌داده‌شده از عکس تکلیف:\n${ocr}`);
  return parts.join('\n\n');
}

export function toLlmHistory(messages: ThreadMessage[]): ThreadMessage[] {
  return messages
    .map((item) => ({
      role: item.role,
      content:
        item.role === 'user'
          ? buildUserTurnForLlm(item.content, item.ocrText)
          : item.content,
    }))
    .filter((item) => item.role !== 'system' && item.content.trim().length > 0)
    .slice(-MAX_HISTORY_MESSAGES);
}
