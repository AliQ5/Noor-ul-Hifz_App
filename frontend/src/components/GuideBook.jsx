import React, { useState } from 'react';
import {
  BookOpen,
  Search,
  Sparkles,
  Users2,
  Upload,
  Table,
  FileSpreadsheet,
  FileText,
  Globe,
  ShieldCheck,
  ChevronDown,
  ChevronUp,
  Lightbulb
} from 'lucide-react';
import { useI18n } from '../i18n';

const GUIDE_CONTENT = {
  en: [
    {
      id: 'getting_started',
      title: '1. Quick Start & Initial Setup',
      tag: 'Setup',
      icon: Sparkles,
      summary: 'Configure your academy branding, logo, language, and daily attendance workbook rules.',
      steps: [
        'Open Settings → Brand & Identity to set your Academy Name, Arabic Subtitle, and upload your official logo (used in PDF reports and the sidebar).',
        'Use the top-right Language Selector or Settings → Language & Appearance to switch between English, Arabic (RTL), Urdu (RTL), and Simplified Chinese.',
        'In Settings → Excel Import, configure the default Worksheet Name, Date Cell (e.g. G1), and ID/Name columns if your institute uses a fixed daily Excel template.',
      ],
      tip: 'Your logo and academy title automatically appear on every exported PDF report.'
    },
    {
      id: 'bulk_students',
      title: '2. Bulk Student Import & Column Mapping',
      tag: 'Onboarding',
      icon: Upload,
      summary: 'Import hundreds of students at once from any Excel file with flexible column mapping.',
      steps: [
        'Go to All Students → Bulk Import Students or Batches → Bulk Import.',
        'Drop or select any .xlsx / .xlsm workbook containing student IDs and names (Batch/Class and Age are optional).',
        'Choose the Worksheet and Header Row #, then map Student ID, Student Name, optional Batch, and optional Age dropdowns to the matching Excel columns.',
        'Optionally enter a Fallback Batch Name to assign all students automatically (missing batches are created automatically).',
        'Check the live mapped preview table and click Confirm & Import Students.',
      ],
      tip: 'Even if your Excel columns are in any order (e.g. Age first, then Roll No, then Name), the mapper places every field accurately.'
    },
    {
      id: 'batches_order_filter',
      title: '3. Batches, Custom Ordering & Date Range Filters',
      tag: 'Batches',
      icon: Users2,
      summary: 'Arrange students in your exact desired sequence and filter batch rosters or analytics by custom dates.',
      steps: [
        'Select any batch in Batches & Classes → Class Rosters & Custom Order.',
        'Drag rows using the grip handle or click the Up / Down arrows to arrange students in any non-sequential order (for example: 1002, 1004, 1001, 1003). Order saves automatically.',
        'Use the Filter Roster Bar to view stats for All-Time, Today, Yesterday, Specific Date, Custom Range (From – To), This Week, Month, or Year.',
        'You can also filter by a specific Category (e.g. show only students with Absent or Takheer marks during that date range).',
        'Switch to Progress & Comparative Analytics to compare batch scores across Today, Week, Month, Year, Specific Date, or Custom Range.',
      ],
      tip: 'Your custom student arrangement automatically carries over to the Excel Copy Matrix and Exported Excel Rosters.'
    },
    {
      id: 'excel_copy_paste',
      title: '4. Copy-Paste Categories Directly into Excel',
      tag: 'Excel Copy',
      icon: Table,
      summary: 'Copy Absent, Takheer, Sabaq, Sabaqi, and Manzil counts for an entire batch as ready-to-paste Excel cells.',
      steps: [
        'In Batches → Class Rosters, click Copy Full Table or Copy Values Only directly after filtering, OR open the dedicated Excel Copy Matrix tab.',
        'Select the target Batch, Timeframe / Custom Date Range, and toggle which category columns to include.',
        'Choose options: Include ID / Name / Headers, Leave cell blank when 0, or switch between Rows = Students and Rows = Categories.',
        'Click Copy Category Cells Only if your master Excel sheet already has student IDs and names in columns A & B, then click cell C2 in Excel and press Ctrl+V.',
      ],
      tip: 'Values are copied as Tab-Separated Cells (\\t), so every category lands in its own separate Excel cell across each student row.'
    },
    {
      id: 'daily_entry_import',
      title: '5. Daily Entry & Attendance Sheet Import',
      tag: 'Daily Logs',
      icon: FileSpreadsheet,
      summary: 'Record daily marks manually or parse teacher Excel attendance workbooks.',
      steps: [
        'Open Daily Entry & Import → Manual Student Entry to mark Absent, Takheer, Sabaq, Sabaqi, Manzil, or custom categories for an individual student.',
        'Open Excel File Import to upload daily attendance sheets (.xlsx / .xlsm). The parser supports both traditional Urdu row-block sheets and standard tabular headers.',
        'Verify the detected Report Date (or override it) and preview parsed counts before clicking Confirm & Save Records.',
      ],
      tip: 'Re-uploading a sheet for the same student and date updates the existing record cleanly without creating duplicates.'
    },
    {
      id: 'reports_pdf',
      title: '6. Student Reports, Category Collector & Branded PDFs',
      tag: 'Reports',
      icon: FileText,
      summary: 'Generate dynamic Excel workbooks with charts and branded PDF transcripts, or collect flagged students.',
      steps: [
        'In Student Reports → Single Student Report, search by ID or pick from a Batch, apply any date filter, and export Dynamic Excel (.xlsx) with native Bar/Pie charts or Download PDF with your academy logo.',
        'Switch to Collect Category Roster (Multi-Student) to list all students flagged in a category (e.g. Absent Today, Takheer This Week, or Custom Range).',
        'Use Copy All IDs (Comma) or Copy List to paste student IDs into WhatsApp/SMS broadcasts, or download the roster as Excel/PDF.',
      ],
      tip: 'Dynamic Excel files include live =SUM(...) formulas so edits in Microsoft Excel update charts automatically.'
    },
    {
      id: 'data_safety',
      title: '7. Offline Storage, Backups & Maintenance',
      tag: 'Data Safety',
      icon: ShieldCheck,
      summary: 'Keep your SQLite database backed up and optimized 100% offline.',
      steps: [
        'All student records live privately on your PC in SQLite WAL mode (%LOCALAPPDATA%\\Noor-ul-Hifz\\student_logs.db in packaged builds).',
        'Open Settings → Data & Maintenance anytime to create an Instant Backup (.db snapshot), open the data folder, or run Optimize Database.',
      ],
      tip: 'Keep periodic backups on a USB drive or cloud folder for extra peace of mind.'
    }
  ],

  ar: [
    {
      id: 'getting_started',
      title: '١. البدء السريع والإعداد الأولي',
      tag: 'الإعداد',
      icon: Sparkles,
      summary: 'تخصيص اسم المؤسسة والشعار واللغة وإعدادات استيراد إكسل.',
      steps: [
        'افتح الإعدادات ← الهوية والشعار لتعيين اسم المدرسة والعنوان العربي الفرعي ورفع الشعار الرسمي (يظهر في تقارير PDF والشريط الجانبي).',
        'استخدم محدد اللغة في الأعلى أو الإعدادات ← اللغة والمظهر للتبديل بين العربية والإنجليزية والأردية والصينية المبسطة مع دعم RTL.',
        'في الإعدادات ← استيراد إكسل، حدد اسم الورقة وخلية التاريخ (مثل G1) وأعمدة أرقام وأسماء الطلاب.',
      ],
      tip: 'يظهر الشعار واسم المؤسسة تلقائياً في رأس كل ملف PDF يتم تصديره.'
    },
    {
      id: 'bulk_students',
      title: '٢. الاستيراد الجماعي للطلاب ومطابقة الأعمدة',
      tag: 'الطلاب',
      icon: Upload,
      summary: 'استيراد مئات الطلاب دفعة واحدة من أي ملف إكسل مع مطابقة مرنة للأعمدة.',
      steps: [
        'انتقل إلى جميع الطلاب ← استيراد الطلاب جماعياً أو الحلقات ← استيراد جماعي.',
        'اسحب أو اختر ملف (.xlsx / .xlsm) يحتوي على رقم الطالب والاسم (الحلقة والعمر اختياريان).',
        'حدد الورقة ورقم صف العناوين، ثم طابق أعمدة: رقم الطالب، الاسم، الحلقة (اختياري)، والعمر (اختياري).',
        'يمكنك كتابة اسم حلقة افتراضية ليتم تعيين الطلاب إليها وإنشاء الحلقات المفقودة تلقائياً.',
        'راجع جدول المعاينة ثم اضغط تأكيد واستيراد الطلاب.',
      ],
      tip: 'يعمل الاستيراد بغض النظر عن ترتيب الأعمدة في ملف إكسل.'
    },
    {
      id: 'batches_order_filter',
      title: '٣. الحلقات، الترتيب المخصص، وتصفية التواريخ',
      tag: 'الحلقات',
      icon: Users2,
      summary: 'رتب طلاب الحلقة كما تشاء وقم بتصفية القوائم والتحليلات حسب نطاق تاريخ مخصص.',
      steps: [
        'اختر أي حلقة في الحلقات والفصول ← قوائم الحلقات والترتيب المخصص.',
        'اسحب الصفوف من مقبض السحب أو استخدم أزرار الصعود/النزول لترتيب الطلاب بالترتيب الذي تريده (مثلاً: 1002، 1004، 1001، 1003). يتم الحفظ تلقائياً.',
        'استخدم شريط التصفية لعرض الإحصائيات لليوم أو أمس أو تاريخ محدد أو نطاق مخصص (من - إلى) أو أسبوع أو شهر أو سنة.',
        'يمكنك التصفية حسب فئة محددة لإظهار الطلاب المسجل عليهم غياب أو تأخير فقط.',
        'في تبويب التقدم والتحليلات المقارنة، يمكنك مقارنة الحلقات وفق أي نطاق زمني مخصص.',
      ],
      tip: 'الترتيب المخصص ينعكس تلقائياً في مصفوفة نسخ إكسل وتصدير القائمة.'
    },
    {
      id: 'excel_copy_paste',
      title: '٤. نسخ ولصق الفئات مباشرة في خلايا إكسل',
      tag: 'نسخ إكسل',
      icon: Table,
      summary: 'نسخ قيم الغياب والتأخير والسبق والسبقي والمنزل لصفوف الحلقة كاملة في خلايا إكسل منفصلة.',
      steps: [
        'من شريط قائمة الحلقة اضغط نسخ الجدول كاملاً أو نسخ الأرقام فقط، أو افتح تبويب مصفوفة نسخ إكسل.',
        'اختر الحلقة والفترة الزمنية والأعمدة المطلوب تضمينها.',
        'حدد الخيارات: تضمين الرقم والاسم والعناوين، ترك الخلية فارغة عند 0، أو التبديل بين (الصفوف = الطلاب) و(الصفوف = الفئات).',
        'اضغط نسخ خلايا الفئات فقط إذا كان ملف إكسل لديك يحتوي مسبقاً على الأسماء، ثم الصق بـ Ctrl+V.',
      ],
      tip: 'يتم النسخ بتنسيق الجدولة (Tab)، لذا توضع كل قيمة في خلية مستقلة داخل إكسل.'
    },
    {
      id: 'daily_entry_import',
      title: '٥. الإدخال اليومي واستيراد كشف الحضور',
      tag: 'الإدخال اليومي',
      icon: FileSpreadsheet,
      summary: 'تسجيل الملاحظات يدوياً أو استيراد كشوفات المعلمين اليومية من إكسل.',
      steps: [
        'استخدم الإدخال اليدوي لتسجيل الغياب والتأخير والسبق والسبقي والمنزل لأي طالب.',
        'استخدم استيراد ملف إكسل لرفع كشف المعلم (.xlsx / .xlsm) ومعاينة السجلات والتاريخ قبل الحفظ.',
      ],
      tip: 'إعادة الحفظ لنفس الطالب ونفس التاريخ يحدّث السجل دون تكرار.'
    },
    {
      id: 'reports_pdf',
      title: '٦. تقارير الطلاب، جامع الفئات، وتصدير PDF وإكسل',
      tag: 'التقارير',
      icon: FileText,
      summary: 'تصدير تقارير إكسل تفاعلية بالرسوم البيانية وملفات PDF رسمية بالشعار.',
      steps: [
        'في تقارير الطلاب ← تقرير طالب فردي، ابحث بالرقم أو الحلقة واختر الفترة ثم صدّر إكسل ديناميكي أو PDF.',
        'في جمع قائمة الفئة (عدة طلاب)، اجمع كل المتغيبين أو المتأخرين لفترة محددة وانسخ أرقامهم بضغطة زر.',
      ],
      tip: 'ملفات إكسل تحتوي على معادلات =SUM حية تتحدث تلقائياً عند التعديل.'
    },
    {
      id: 'data_safety',
      title: '٧. التخزين المحلي والنسخ الاحتياطي',
      tag: 'الأمان',
      icon: ShieldCheck,
      summary: 'حفظ قاعدة البيانات محلياً بدون إنترنت مع نسخ احتياطي فوري.',
      steps: [
        'تُحفظ جميع البيانات محلياً على جهازك بصيغة SQLite في %LOCALAPPDATA%\\Noor-ul-Hifz\\student_logs.db.',
        'من الإعدادات ← البيانات والصيانة يمكنك إنشاء نسخة احتياطية فورية أو فتح مجلد البيانات أو تحسين قاعدة البيانات.',
      ],
      tip: 'احتفظ بنسخة احتياطية دورية على وحدة تخزين خارجية.'
    }
  ],

  ur: [
    {
      id: 'getting_started',
      title: '١۔ فوری آغاز اور ابتدائی سیٹ اپ',
      tag: 'سیٹ اپ',
      icon: Sparkles,
      summary: 'اپنے ادارے کا نام، لوگو، زبان اور روزانہ ایکسل شیٹ کے قواعد سیٹ کریں۔',
      steps: [
        'ترتیبات ← ادارے کا نام و لوگو کھولیں اور مدرسے کا نام، عربی ذیلی نام اور لوگو اپ لوڈ کریں (یہ PDF رپورٹس اور سائیڈ بار میں نظر آئے گا)۔',
        'اوپر موجود زبان مینو یا ترتیبات ← زبان اور ظاہری شکل سے انگریزی، عربی، اردو یا آسان چینی زبان منتخب کریں۔',
        'ترتیبات ← ایکسل امپورٹ میں ورک شیٹ کا نام، تاریخ کا سیل (مثلاً G1) اور آئی ڈی/نام کے کالم سیٹ کریں۔',
      ],
      tip: 'آپ کا لوگو اور ادارے کا نام خودکار طور پر ہر PDF رپورٹ پر شامل ہو جاتا ہے۔'
    },
    {
      id: 'bulk_students',
      title: '٢۔ بلک طلبہ امپورٹ اور کالم میپنگ',
      tag: 'امپورٹ',
      icon: Upload,
      summary: 'کسی بھی ایکسل فائل سے سینکڑوں طلبہ کالم میپنگ کے ذریعے ایک ساتھ شامل کریں۔',
      steps: [
        'تمام طلبہ ← بلک طلبہ امپورٹ یا حلقے ← بلک امپورٹ پر کلک کریں۔',
        'کوئی بھی .xlsx یا .xlsm فائل منتخب کریں جس میں طلبہ کا آئی ڈی اور نام ہو (حلقہ اور عمر اختیاری ہیں)۔',
        'شیٹ اور ہیڈر قطار منتخب کریں، پھر Student ID، Name، Batch اور Age کے لیے ایکسل کالمز کی میپنگ کریں۔',
        'اگر ایکسل میں حلقہ کا کالم نہ ہو تو Fallback Batch میں کلاس کا نام لکھ دیں؛ نئے حلقے خود بن جائیں گے۔',
        'لائیو پیش نظارہ چیک کریں اور تصدیق کر کے محفوظ کریں۔',
      ],
      tip: 'ایکسل میں کالمز کسی بھی ترتیب میں ہوں، میپنگ کے ذریعے ڈیٹا بالکل درست جگہ محفوظ ہوتا ہے۔'
    },
    {
      id: 'batches_order_filter',
      title: '٣۔ حلقے، حسبِ منشا ترتیب اور تاریخ کے فلٹر',
      tag: 'حلقے',
      icon: Users2,
      summary: 'حلقے میں طلبہ کو اپنی مرضی کی ترتیب سے رکھیں اور مخصوص تاریخ یا مدت کے مطابق فلٹر کریں۔',
      steps: [
        'حلقے اور کلاسز میں کوئی بھی حلقہ منتخب کریں۔',
        'طلبہ کو ڈریگ کر کے یا اوپر/نیچے تیروں (Arrows) کی مدد سے اپنی مرضی کی ترتیب میں لگائیں (مثلاً 1002، 1004، 1001، 1003)۔ ترتیب خود بخود محفوظ ہو جائے گی۔',
        'فہرست کے اوپر موجود فلٹر بار سے آج، کل، مخصوص تاریخ، مخصوص مدت (از - تا)، ہفتہ، مہینہ یا سال کے ریکارڈ فلٹر کریں۔',
        'آپ کسی خاص کیٹیگری (مثلاً صرف غیر حاضر یا تاخیر والے طلبہ) کے مطابق بھی فہرست فلٹر کر سکتے ہیں۔',
        'تقابلی تجزیہ ٹیب میں بھی مخصوص تاریخ اور تاریخ کی حد (Range) کے مطابق حلقوں کا موازنہ دستیاب ہے۔',
      ],
      tip: 'آپ کی مقرر کردہ طلبہ کی ترتیب ایکسل کاپی میٹرکس اور ایکسل ایکسپورٹ میں بھی برقرار رہتی ہے۔'
    },
    {
      id: 'excel_copy_paste',
      title: '٤۔ ایکسل سیلز میں براہِ راست کاپی پیسٹ',
      tag: 'ایکسل کاپی',
      icon: Table,
      summary: 'پورے حلقے کی غیر حاضری، تاخیر، سبق، سبقی اور منزل کو ایک کلک میں ایکسل سیلز کے لیے کاپی کریں۔',
      steps: [
        'حلقے کی فہرست میں فلٹر لگانے کے بعد "مکمل جدول کاپی کریں" یا "صرف نمبرز کاپی کریں" دبائیں، یا ایکسل کاپی میٹرکس ٹیب کھولیں۔',
        'حلقہ، تاریخ/مدت اور مطلوبہ کیٹیگری کالمز منتخب کریں۔',
        'اختیارات سیٹ کریں: آئی ڈی/نام/ہیڈر شامل کریں، 0 کی جگہ خانہ خالی چھوڑیں، اور قطاروں کا رخ (طلبہ یا کیٹیگریز) چنیں۔',
        'اگر آپ کی اصل ایکسل شیٹ میں طلبہ کے نام پہلے سے موجود ہیں تو "صرف کیٹیگری سیلز کاپی کریں" دبائیں اور ایکسل میں Ctrl+V کر دیں۔',
      ],
      tip: 'ہر ویلیو Tab سے الگ کی جاتی ہے، اس لیے ہر کیٹیگری ایکسل میں اپنے الگ سیل میں پیسٹ ہوتی ہے۔'
    },
    {
      id: 'daily_entry_import',
      title: '٥۔ روزانہ اندراج اور ایکسل شیٹ امپورٹ',
      tag: 'روزانہ اندراج',
      icon: FileSpreadsheet,
      summary: 'طلبہ کی روزانہ حاضری دستی درج کریں یا اساتذہ کی ایکسل شیٹ امپورٹ کریں۔',
      steps: [
        'دستی اندراج میں طالب علم کا آئی ڈی، نام، تاریخ اور متعلقہ کیٹیگریز پر ٹک لگا کر محفوظ کریں۔',
        'ایکسل امپورٹ میں اساتذہ کی .xlsx / .xlsm شیٹ اپ لوڈ کریں، تاریخ کی تصدیق کریں اور ریکارڈ محفوظ کریں۔',
      ],
      tip: 'ایک ہی تاریخ پر دوبارہ اندراج کرنے سے پرانا ریکارڈ اپ ڈیٹ ہو جاتا ہے، ڈبل نہیں بنتا۔'
    },
    {
      id: 'reports_pdf',
      title: '٦۔ طلبہ رپورٹس، کیٹیگری کلکشن اور PDF / Excel',
      tag: 'رپورٹس',
      icon: FileText,
      summary: 'چارٹس والی ڈائنامک ایکسل اور لوگو والی باقاعدہ PDF رپورٹس ڈاؤن لوڈ کریں۔',
      steps: [
        'طلبہ رپورٹس میں کسی طالب علم کا کارکردگی کارڈ دیکھیں اور Dynamic Excel یا Download PDF حاصل کریں۔',
        'کیٹیگری کے مطابق طلبہ جمع کریں ٹیب میں آج، کل یا کسی بھی مدت کے غیر حاضر/تاخیر والے تمام طلبہ نکالیں اور ایک کلک میں تمام آئی ڈیز کاپی کریں۔',
      ],
      tip: 'ڈائنامک ایکسل فائلز میں =SUM فارمولے شامل ہوتے ہیں جو ایڈٹ کرنے پر خود اپ ڈیٹ ہوتے ہیں۔'
    },
    {
      id: 'data_safety',
      title: '٧۔ آف لائن ڈیٹا اور بیک اپ',
      tag: 'حفاظت',
      icon: ShieldCheck,
      summary: 'مکمل آف لائن SQLite ڈیٹا بیس اور فوری بیک اپ سہولت۔',
      steps: [
        'آپ کا تمام ڈیٹا محفوظ طریقے سے آپ کے کمپیوٹر پر %LOCALAPPDATA%\\Noor-ul-Hifz\\student_logs.db میں رہتا ہے۔',
        'ترتیبات ← ڈیٹا اور بیک اپ سے کسی بھی وقت Instant Backup بنائیں یا ڈیٹا فولڈر کھولیں۔',
      ],
      tip: 'اہم ریکارڈ کی حفاظت کے لیے وقتاً فوقتاً بیک اپ کاپی USB میں محفوظ کر لیں۔'
    }
  ],

  zh: [
    {
      id: 'getting_started',
      title: '1. 快速开始与初始设置',
      tag: '基础设置',
      icon: Sparkles,
      summary: '配置学院名称、徽标 Logo、界面语言及日常考勤表导入规则。',
      steps: [
        '前往 系统设置 → 品牌与标识，设置学院名称、副标题并上传官方徽标（自动应用于 PDF 报告和侧边栏）。',
        '通过右上角语言切换器或 系统设置 → 语言与外观，随时切换简体中文、英语、阿拉伯语 (RTL) 和乌尔都语 (RTL)。',
        '在 系统设置 → Excel 导入配置 中，设置日常考勤表的默认工作表名称、日期单元格（如 G1）和学号/姓名列。',
      ],
      tip: '上传的徽标与学院标题会自动嵌入每一份导出的 PDF 成绩单。'
    },
    {
      id: 'bulk_students',
      title: '2. 批量导入学生与列映射',
      tag: '批量导入',
      icon: Upload,
      summary: '从任意 Excel 文件一次性批量导入大量学生，支持灵活映射各列字段。',
      steps: [
        '在 所有学生 → 批量导入学生 或 班级与分组 → 批量导入学生 打开导入向导。',
        '拖拽或选择任意包含学号和姓名的 .xlsx / .xlsm 文件（班级和年龄为可选项）。',
        '选择工作表和表头行号，将表格中的列分别映射到 学号、姓名、可选班级 和 可选年龄。',
        '若表格中没有班级列，可填写默认班级名称，系统会自动创建不存在的班级。',
        '核对映射预览后点击 确认并导入学生。',
      ],
      tip: '无论 Excel 中列顺序如何排列，通过列映射均可准确无误地导入数据库。'
    },
    {
      id: 'batches_order_filter',
      title: '3. 班级管理、自定义排序与日期筛选',
      tag: '班级排序',
      icon: Users2,
      summary: '按您希望的顺序自由排列班级学生，并按自定义日期范围筛选名册与对比分析。',
      steps: [
        '打开 班级与分组 → 班级名册与自定义排序，选择目标班级。',
        '拖动行首手柄或点击 上移 / 下移 箭头，将学生排列为任意自定义顺序（如 1002、1004、1001、1003），修改会自动保存。',
        '使用名册顶部的筛选栏，按 全部时间、今天、昨天、指定日期、自定义日期范围 (从-到)、本周、本月 或 本年 查看统计。',
        '还可按特定问题类别（如仅查看在选定时间段内缺勤或迟到的学生）进行筛选。',
        '在 进度与对比分析 标签页同样支持按指定日期与自定义日期范围比较各班表现。',
      ],
      tip: '自定义的班级学生顺序会自动同步到 Excel 复制矩阵和导出的 Excel 名册中。'
    },
    {
      id: 'excel_copy_paste',
      title: '4. 按 Excel 单元格格式一键复制整班记录',
      tag: 'Excel 复制',
      icon: Table,
      summary: '将整班学生的缺勤、迟到、新课、复习等各项数据复制为独立 Excel 单元格。',
      steps: [
        '在筛选后的班级名册中直接点击 复制完整表格 / 仅复制数值，或切换到 Excel 复制矩阵 标签页。',
        '选择目标班级、时间范围和需要包含的类别列。',
        '自由切换选项：是否包含学号/姓名/表头、数值为 0 时是否留空，以及 行=学生 或 行=类别 布局。',
        '若您的主 Excel 表已有学号和姓名列，点击 仅复制类别数值单元格，然后在 Excel 目标单元格按 Ctrl+V 粘贴即可。',
      ],
      tip: '内容采用制表符 (\\t) 分隔，粘贴到 Excel 后每个类别都会准确落入同一行的独立单元格。'
    },
    {
      id: 'daily_entry_import',
      title: '5. 每日手动录入与考勤表导入',
      tag: '每日录入',
      icon: FileSpreadsheet,
      summary: '手动登记单名学生日常表现或批量解析教师考勤工作簿。',
      steps: [
        '在 每日录入与导入 → 手动录入学生 中填写学号、姓名、日期并勾选对应状态保存。',
        '在 Excel 文件导入 中上传 .xlsx / .xlsm 考勤表，预览识别到的日期与人数后点击 确认并保存记录。',
      ],
      tip: '同一天同一学生的重复录入会自动覆盖更新，不会产生重复数据。'
    },
    {
      id: 'reports_pdf',
      title: '6. 学生报告、分类汇总与 PDF/Excel 导出',
      tag: '报告导出',
      icon: FileText,
      summary: '生成带原生图表和公式的动态 Excel 报告以及带学院徽标的 PDF 正式报告。',
      steps: [
        '在 学生报告 → 单个学生报告 按学号或班级查找学生，选择日期过滤后导出 动态 Excel (.xlsx) 或 下载 PDF。',
        '切换到 按类别收集名单 (多学生) 可汇总某日或某时段内特定类别（如今日缺勤）的所有学生，支持一键复制全部学号。',
      ],
      tip: '导出的动态 Excel 含实时 =SUM(...) 公式，修改数据后图表会自动更新。'
    },
    {
      id: 'data_safety',
      title: '7. 离线本地存储与数据备份',
      tag: '数据安全',
      icon: ShieldCheck,
      summary: '完全离线运行的 SQLite 数据库与一键备份维护工具。',
      steps: [
        '所有记录 100% 离线安全保存在本地电脑（打包版路径：%LOCALAPPDATA%\\Noor-ul-Hifz\\student_logs.db）。',
        '在 系统设置 → 数据与维护 中可随时执行 即时备份、打开数据文件夹 或 优化数据库。',
      ],
      tip: '建议定期将备份的 .db 文件复制到 U 盘或安全目录中保管。'
    }
  ]
};

export default function GuideBook({ accentColor = '#4776D8' }) {
  const { lang, t } = useI18n();
  const [searchTerm, setSearchTerm] = useState('');
  const [openId, setOpenId] = useState('getting_started');

  const sections = GUIDE_CONTENT[lang] || GUIDE_CONTENT.en;
  const filtered = sections.filter((sec) => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return true;
    return (
      sec.title.toLowerCase().includes(q) ||
      sec.summary.toLowerCase().includes(q) ||
      sec.tag.toLowerCase().includes(q) ||
      sec.steps.some((st) => st.toLowerCase().includes(q))
    );
  });

  return (
    <div className="max-w-4xl space-y-6">
      {/* Header Banner */}
      <div
        className="p-6 rounded-2xl text-white shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        style={{ background: `linear-gradient(135deg, ${accentColor}, #1e293b)` }}
      >
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-xs font-bold">
            <BookOpen className="w-3.5 h-3.5" />
            <span>Noor-ul-Hifz V4.3 Handbook</span>
          </div>
          <h3 className="text-xl font-black">{t('guide_title')}</h3>
          <p className="text-xs text-white/85 max-w-2xl">{t('guide_subtitle')}</p>
        </div>
      </div>

      {/* Search Box */}
      <div className="relative">
        <Search className="w-4 h-4 absolute top-3.5 start-3.5 text-slate-400" />
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder={t('guide_search_placeholder')}
          className="w-full ps-10 pe-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500 shadow-xs"
        />
      </div>

      {/* Topic Cards */}
      <div className="space-y-3">
        {filtered.map((sec) => {
          const Icon = sec.icon;
          const isOpen = searchTerm.trim().length > 0 || openId === sec.id;
          return (
            <div
              key={sec.id}
              className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden transition-all"
            >
              <button
                type="button"
                onClick={() => setOpenId(isOpen && !searchTerm.trim() ? '' : sec.id)}
                className="w-full p-5 flex items-center justify-between gap-4 text-start hover:bg-slate-50/70 dark:hover:bg-slate-800/40 cursor-pointer"
              >
                <div className="flex items-center gap-3.5">
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                    style={{ backgroundColor: `${accentColor}18`, color: accentColor }}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white">{sec.title}</h4>
                      <span
                        className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                        style={{ backgroundColor: `${accentColor}15`, color: accentColor }}
                      >
                        {sec.tag}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{sec.summary}</p>
                  </div>
                </div>
                {isOpen ? (
                  <ChevronUp className="w-4 h-4 text-slate-400 flex-shrink-0" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-400 flex-shrink-0" />
                )}
              </button>

              {isOpen && (
                <div className="px-5 pb-5 pt-1 border-t border-slate-100 dark:border-slate-800/70 space-y-3">
                  <ol className="space-y-2 pt-2">
                    {sec.steps.map((step, idx) => (
                      <li key={idx} className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                        <span
                          className="w-5 h-5 rounded-full text-[10px] font-black text-white flex items-center justify-center flex-shrink-0 mt-0.5"
                          style={{ backgroundColor: accentColor }}
                        >
                          {idx + 1}
                        </span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ol>

                  {sec.tip && (
                    <div className="p-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-900/50 flex items-start gap-2 text-xs text-amber-800 dark:text-amber-200">
                      <Lightbulb className="w-4 h-4 text-amber-500 flex-shrink-0 mt-0.5" />
                      <span>{sec.tip}</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
