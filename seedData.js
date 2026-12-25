export const SEED_COURSES = [
  {
    id: 'course-giao-tiep-ai',
    title: 'Tiếng Anh Giao Tiếp (ELSA Style)',
    category: 'Giao tiếp',
    price: '4.500.000 đ',
    sessions: '24 buổi (3 tháng)',
    level: 'Cơ bản - Trung cấp',
    badge: 'Phổ biến nhất',
    color: 'from-teal-600 to-emerald-600',
    features: [
      'Luyện phát âm chuẩn AI mỗi ngày',
      '100% thực hành phản xạ cùng GV bản xứ',
      'Cam kết tự tin giao tiếp sau 1 khóa',
    ],
    order: 1,
  },
  {
    id: 'course-ielts-65',
    title: 'Luyện Thi IELTS 6.5+',
    category: 'Chứng chỉ',
    price: '8.900.000 đ',
    sessions: '36 buổi (4.5 tháng)',
    level: 'Band 4.5 - 6.5+',
    badge: 'Cam kết đầu ra',
    color: 'from-[#1E3A8A] to-blue-700',
    features: [
      'Lộ trình cá nhân hóa theo năng lực',
      'Thi thử chuẩn format British Council',
      'Chữa bài Writing & Speaking 1-1',
    ],
    order: 2,
  },
  {
    id: 'course-doanh-nghiep',
    title: 'Tiếng Anh Doanh Nghiệp (Axcela Style)',
    category: 'Đi làm',
    price: '6.200.000 đ',
    sessions: '30 buổi (3.5 tháng)',
    level: 'Mọi trình độ',
    badge: 'Linh hoạt giờ học',
    color: 'from-slate-800 to-[#1E3A8A]',
    features: [
      'Kỹ năng thuyết trình, đàm phán, viết email',
      'Thực hành qua tình huống công sở thực tế',
      'Đánh giá năng lực chuẩn CEFR',
    ],
    order: 3,
  },
  {
    id: 'course-thieu-nhi',
    title: 'Tiếng Anh Thiếu Nhi (ILA Style)',
    category: 'Trẻ em',
    price: '5.400.000 đ',
    sessions: '28 buổi (3.5 tháng)',
    level: '6 - 12 tuổi',
    badge: 'Học qua trải nghiệm',
    color: 'from-amber-500 to-orange-500',
    features: [
      'Phát triển tư duy & kỹ năng thế kỷ 21',
      'Phương pháp học qua dự án (Project-based)',
      'Báo cáo tiến độ định kỳ cho phụ huynh',
    ],
    order: 4,
  },
];

export const SEED_ARTICLES = [
  {
    id: 'article-spaced-repetition',
    category: 'Từ vựng',
    readTime: '5 phút đọc',
    date: '22/12/2026',
    title: 'Phương pháp Spaced Repetition: Nhớ 1000 từ vựng tiếng Anh không bao giờ quên',
    summary:
      'Khám phá cách não bộ lưu trữ thông tin và ứng dụng kỹ thuật lặp lại ngắt quãng chuẩn khoa học như BBC Learning English.',
    content:
      'Spaced Repetition (Lặp lại ngắt quãng) là phương pháp học tập dựa trên đường cong lãng quên của Ebbinghaus. Thay vì học nhồi 50 từ mới trong một buổi rồi quên sạch sau 3 ngày, bạn ôn tập từ vựng đúng vào thời điểm não bộ sắp quên: sau 1 ngày, 3 ngày, 7 ngày, 14 ngày và 30 ngày.\n\nTại iEnglish.edu.vn, mỗi từ vựng đều đi kèm ngữ cảnh câu thực tế, phiên âm IPA chuẩn quốc tế và bài tập nhắc lại tự động trong cổng LMS. Hãy dành 15 phút mỗi sáng ôn tập bộ thẻ từ theo chủ đề IELTS hoặc công sở, kết hợp đọc to thành tiếng để kích hoạt trí nhớ âm thanh.',
    tagColor: 'bg-teal-100 text-teal-800',
    order: 1,
  },
  {
    id: 'article-5-loi-phat-am',
    category: 'Phát âm',
    readTime: '4 phút đọc',
    date: '20/12/2026',
    title: '5 lỗi phát âm tiếng Anh kinh điển người Việt hay mắc và cách sửa nhanh',
    summary:
      'Hướng dẫn chi tiết cách đặt lưỡi, bật âm cuối (ending sounds) và nối âm tự nhiên giúp bạn nói chuẩn như người bản xứ.',
    content:
      '1. Bỏ quên âm cuối (Ending sounds): Trong tiếng Việt không bật âm gió cuối từ như /s/, /t/, /k/, /d/. Khi thiếu âm cuối, từ "like" dễ bị nghe nhầm thành "lie".\n\n2. Nhầm lẫn âm /θ/ và /ð/ với âm "th" tiếng Việt: Hãy đặt nhẹ đầu lưỡi giữa hai hàm răng và đẩy hơi nhẹ ra ngoài khi đọc "think" hoặc "this".\n\n3. Thiếu trọng âm từ (Word Stress): Trọng âm sai làm người bản xứ khó nhận diện từ dù bạn đọc đúng từng âm.\n\n4. Chưa phân biệt nguyên âm ngắn và dài như /ɪ/ ("ship") và /iː/ ("sheep").\n\n5. Đọc đều giọng thiếu ngữ điệu câu (Intonation). Thực hành shadowing 10 phút mỗi ngày cùng bài nghe chuẩn sẽ cải thiện rõ rệt sau 2 tuần.',
    tagColor: 'bg-amber-100 text-amber-800',
    order: 2,
  },
  {
    id: 'article-ielts-reading',
    category: 'Chiến thuật IELTS',
    readTime: '7 phút đọc',
    date: '18/12/2026',
    title: 'Bí quyết đạt 7.5 IELTS Reading chỉ với kỹ thuật Skimming & Scanning',
    summary:
      'Làm sao để quản lý 60 phút cho 3 bài đọc dài? Tổng hợp chiến thuật khoanh vùng từ khóa và xử lý dạng bài True/False/Not Given.',
    content:
      'Để chinh phục IELTS Reading 7.5+ trong 60 phút, bạn không nên dịch từng chữ mà cần kết hợp nhuần nhuyễn Skimming (đọc lướt nắm ý chính đoạn văn) và Scanning (quét nhanh tìm từ khóa: tên riêng, số liệu, thuật ngữ chuyên ngành).\n\nQuy trình 3 bước hiệu quả:\n• Bước 1 (2 phút): Đọc tiêu đề, tiêu đề phụ và câu chủ đề mỗi đoạn để vẽ bản đồ bài đọc.\n• Bước 2: Đọc kỹ câu hỏi trước, gạch chân từ khóa khó thay thế (năm, địa danh) và từ khóa có thể paraphrase.\n• Bước 3: Đối chiếu chặt chẽ ý nghĩa để phân biệt rõ FALSE (trái ngược thông tin bài đọc) với NOT GIVEN (bài đọc không đề cập).',
    tagColor: 'bg-blue-100 text-[#1E3A8A]',
    order: 3,
  },
];

export const SEED_CLASSES = [
  {
    id: 'class-ielts-k42',
    name: 'IELTS Intensive K42',
    courseTitle: 'Luyện Thi IELTS 6.5+',
    schedule: 'Thứ 2 - Thứ 4 - Thứ 6 • 19:30 - 21:00',
    location: 'Phòng Zoom #04 (Trực tuyến)',
    mode: 'Sắp diễn ra',
    studentCount: 18,
    teacherId: 'seed-teacher-david',
    teacherName: 'Mr. David Nguyen (IELTS 8.5)',
    createdAt: '2026-12-20T08:00:00.000Z',
  },
  {
    id: 'class-comm-c08',
    name: 'Giao tiếp Phản xạ AI - C08',
    courseTitle: 'Tiếng Anh Giao Tiếp (ELSA Style)',
    schedule: 'Thứ 3 - Thứ 5 • 18:00 - 19:30',
    location: '11 Nguyễn Thái Học, P. Tam Thắng, TP.HCM',
    mode: 'Trực tiếp',
    studentCount: 15,
    teacherId: 'seed-teacher-linh',
    teacherName: 'Ms. Bảo Linh (TESOL)',
    createdAt: '2026-12-21T08:00:00.000Z',
  },
  {
    id: 'class-writing-weekend',
    name: 'IELTS Writing Task 2 Workshop',
    courseTitle: 'Luyện Thi IELTS 6.5+',
    schedule: 'Chủ nhật • 09:00 - 11:00',
    location: '11 Nguyễn Thái Học, P. Tam Thắng, TP.HCM',
    mode: 'Trực tiếp',
    studentCount: 14,
    teacherId: 'seed-teacher-david',
    teacherName: 'Mr. David Nguyen (IELTS 8.5)',
    createdAt: '2026-12-22T08:00:00.000Z',
  },
];

export const SEED_ASSIGNMENTS = [
  {
    id: 'assign-ielts-writing-env',
    title: 'IELTS Writing Task 2 — Environmental Protection',
    type: 'Tự luận',
    duration: '40 phút',
    deadline: '2026-12-30',
    description:
      'Viết bài luận tối thiểu 250 từ thảo luận vai trò của chính phủ và cá nhân trong việc giảm thiểu ô nhiễm môi trường đô thị.',
    teacherId: 'seed-teacher-david',
    teacherName: 'Mr. David Nguyen',
    createdAt: '2026-12-23T09:00:00.000Z',
  },
  {
    id: 'assign-grammar-conditionals',
    title: 'Bài tập Ngữ pháp: Câu điều kiện loại 1, 2, 3',
    type: 'Bài tập',
    duration: '25 phút',
    deadline: '2026-12-28',
    description:
      'Viết 5 câu ví dụ hoàn chỉnh áp dụng câu điều kiện loại 2 và loại 3 gắn với mục tiêu học tập & nghề nghiệp của bạn.',
    teacherId: 'seed-teacher-linh',
    teacherName: 'Ms. Bảo Linh',
    createdAt: '2026-12-24T08:30:00.000Z',
  },
  {
    id: 'assign-speaking-interview',
    title: 'Speaking Practice: Job Interview & Hometown',
    type: 'Thực hành',
    duration: '15 phút',
    deadline: '2027-01-02',
    description:
      'Chuẩn bị dàn ý trả lời Speaking Part 2 (2 phút) giới thiệu thành phố quê hương và định hướng nghề nghiệp trong 3 năm tới.',
    teacherId: 'seed-teacher-david',
    teacherName: 'Mr. David Nguyen',
    createdAt: '2026-12-25T07:00:00.000Z',
  },
];

export const SEED_EXAMS = [
  {
    id: 'exam-quick-grammar-vocab',
    title: 'Bài Thi Thử Trắc Nghiệm Ngữ Pháp & Từ Vựng Chuẩn IELTS',
    description:
      'Gồm 5 câu hỏi thực tế về thì, câu điều kiện, từ vựng học thuật, giới từ và câu bị động. Thời gian làm bài 05:00 phút, chấm điểm và giải thích đáp án tức thì.',
    durationSeconds: 300,
    teacherId: 'seed-teacher-david',
    createdAt: '2026-12-24T10:00:00.000Z',
    questions: [
      {
        id: 1,
        question: 'Choose the correct form of the verb: "She _____ English at iEnglish for two years."',
        options: ['studies', 'has been studying', 'is studying', 'studied'],
        correct: 1,
        explanation:
          'Dùng thì Hiện tại hoàn thành tiếp diễn (has been studying) để nhấn mạnh hành động bắt đầu trong quá khứ và vẫn tiếp diễn đến hiện tại (for two years).',
      },
      {
        id: 2,
        question: 'If I _____ more free time, I would join the IELTS intensive course.',
        options: ['have', 'will have', 'had', 'am having'],
        correct: 2,
        explanation:
          'Đây là câu điều kiện loại 2 (giả định trái với hiện tại): If + S + V2/ed (had), S + would + V.',
      },
      {
        id: 3,
        question: 'Which word is a synonym for "crucial" in academic writing?',
        options: ['Optional', 'Essential', 'Minor', 'Temporary'],
        correct: 1,
        explanation:
          '"Crucial" mang nghĩa tối quan trọng, thiết yếu, đồng nghĩa trực tiếp với "Essential".',
      },
      {
        id: 4,
        question: 'He succeeded _____ passing the final speaking exam with a band score of 8.0.',
        options: ['on', 'at', 'in', 'with'],
        correct: 2,
        explanation: 'Cấu trúc cố định: "succeed in + V-ing" (thành công trong việc làm gì đó).',
      },
      {
        id: 5,
        question: 'The report _____ by the senior teacher before it was sent to the students.',
        options: ['was reviewed', 'reviewed', 'is reviewing', 'has reviewed'],
        correct: 0,
        explanation:
          'Cấu trúc câu bị động ở thì Quá khứ đơn (was reviewed) vì có "by the senior teacher" và vế sau chia quá khứ ("was sent").',
      },
    ],
  },
];

export const SEED_SUBMISSIONS = [
  {
    id: 'sub-demo-101',
    ownerId: 'seed-student-minh-anh',
    studentName: 'Nguyễn Minh Anh',
    assignmentId: 'assign-ielts-writing-env',
    assignmentTitle: 'IELTS Writing Task 2 — Environmental Protection',
    content:
      'In recent decades, environmental pollution has become one of the most pressing global challenges. While governments must enact strict regulations on industrial emissions, individual lifestyle choices such as reducing plastic waste play an equally vital role.',
    status: 'pending',
    score: '',
    feedback: '',
    gradedBy: '',
    submittedAt: '2026-12-25T09:15:00.000Z',
    gradedAt: '',
  },
  {
    id: 'sub-demo-102',
    ownerId: 'seed-student-quoc-bao',
    studentName: 'Trần Quốc Bảo',
    assignmentId: 'assign-speaking-interview',
    assignmentTitle: 'Speaking Unit 4 — Describe your hometown',
    content:
      '[Ghi chú Speaking 02:15] Talking about Ho Chi Minh City: vibrant lifestyle, welcoming community, and rich street food culture.',
    status: 'pending',
    score: '',
    feedback: '',
    gradedBy: '',
    submittedAt: '2026-12-25T10:30:00.000Z',
    gradedAt: '',
  },
  {
    id: 'sub-demo-103',
    ownerId: 'seed-student-hoang-thao',
    studentName: 'Lê Hoàng Thảo',
    assignmentId: 'assign-grammar-conditionals',
    assignmentTitle: 'Business Email Writing — Negotiation',
    content:
      'Dear Mr. John, Thank you for your proposal regarding the Q1 partnership. If we finalize the milestones this week, our team can begin onboarding by early January.',
    status: 'graded',
    score: '8.5',
    feedback:
      'Văn phong chuyên nghiệp, cấu trúc rõ ràng. Lưu ý thêm một số giới từ thương mại chuẩn mực hơn.',
    gradedBy: 'Mr. David Nguyen',
    submittedAt: '2026-12-24T16:40:00.000Z',
    gradedAt: '2026-12-24T19:00:00.000Z',
  },
];

export const SEED_CONSULTATIONS = [
  {
    id: 'consult-demo-1',
    name: 'Phạm Đức Mạnh',
    phone: '0901234567',
    email: 'manh.pham@example.com',
    course: 'Luyện Thi IELTS 6.5+',
    status: 'Mới',
    createdAt: '2026-12-25T04:20:00.000Z',
    updatedAt: '2026-12-25T04:20:00.000Z',
  },
  {
    id: 'consult-demo-2',
    name: 'Võ Thị Thu Hà',
    phone: '0987654321',
    email: 'thuha.vo@example.com',
    course: 'Tiếng Anh Doanh Nghiệp (Axcela Style)',
    status: 'Đã liên hệ',
    createdAt: '2026-12-24T08:05:00.000Z',
    updatedAt: '2026-12-24T10:15:00.000Z',
  },
];

export const PRONUNCIATION_SENTENCES = [
  {
    id: 'pron-1',
    level: 'Cơ bản',
    text: 'Good morning, how are you doing today?',
    meaning: 'Chào buổi sáng, hôm nay bạn thế nào?',
    tip: 'Nhấn mạnh ở "morn-ing" và lên giọng nhẹ cuối câu hỏi.',
  },
  {
    id: 'pron-2',
    level: 'Cơ bản',
    text: 'Could you please speak a little more slowly?',
    meaning: 'Bạn có thể nói chậm lại một chút được không?',
    tip: 'Nối âm nhẹ giữa "Could you" (/kʊdʒuː/) và phát âm rõ âm cuối /s/ ở "please".',
  },
  {
    id: 'pron-3',
    level: 'Cơ bản',
    text: 'I practice speaking English every single day.',
    meaning: 'Tôi luyện nói tiếng Anh mỗi ngày.',
    tip: 'Phát âm rõ cụm /pr/ trong "practice" và âm /ŋ/ ở "speaking".',
  },
  {
    id: 'pron-4',
    level: 'Cơ bản',
    text: 'Thank you very much for your kind help.',
    meaning: 'Cảm ơn bạn rất nhiều vì sự giúp đỡ tận tình.',
    tip: 'Đặt đầu lưỡi giữa hai hàm răng khi phát âm /θ/ trong "Thank".',
  },
  {
    id: 'pron-5',
    level: 'Trung cấp',
    text: 'Effective communication builds strong professional relationships.',
    meaning: 'Giao tiếp hiệu quả xây dựng các mối quan hệ chuyên nghiệp bền vững.',
    tip: 'Chú ý trọng âm từ "ef-FEC-tive" và "com-mu-ni-CA-tion".',
  },
  {
    id: 'pron-6',
    level: 'Trung cấp',
    text: 'Let us schedule a meeting to discuss the project timeline.',
    meaning: 'Hãy lên lịch một cuộc họp để thảo luận về tiến độ dự án.',
    tip: 'Phát âm rõ âm /sk/ hoặc /ʃ/ của "schedule" và âm cuối /t/ ở "project".',
  },
  {
    id: 'pron-7',
    level: 'Trung cấp',
    text: 'Technology has transformed the way students learn languages.',
    meaning: 'Công nghệ đã thay đổi cách học viên học ngoại ngữ.',
    tip: 'Đọc rõ đuôi -ed /d/ trong "transformed" và âm /z/ ở cuối "languages".',
  },
  {
    id: 'pron-8',
    level: 'Trung cấp',
    text: 'Regular feedback helps learners identify their pronunciation gaps.',
    meaning: 'Phản hồi thường xuyên giúp người học nhận ra điểm cần cải thiện trong phát âm.',
    tip: 'Chú ý trọng âm "i-DEN-ti-fy" và âm cuối /s/ ở "helps", "gaps".',
  },
  {
    id: 'pron-9',
    level: 'Nâng cao',
    text: 'Sustainable urban development requires innovative environmental policies.',
    meaning: 'Phát triển đô thị bền vững đòi hỏi các chính sách môi trường sáng tạo.',
    tip: 'Nhấn đúng trọng âm "sus-TAIN-a-ble", "de-VEL-op-ment", "in-NO-va-tive".',
  },
  {
    id: 'pron-10',
    level: 'Nâng cao',
    text: 'Although the presentation was challenging, she articulated her ideas clearly.',
    meaning: 'Dù bài thuyết trình khá thử thách, cô ấy đã diễn đạt ý tưởng rất rõ ràng.',
    tip: 'Giữ nhịp ngắt nghỉ nhẹ sau "challenging" và phát âm rõ "ar-TIC-u-lat-ed".',
  },
  {
    id: 'pron-11',
    level: 'Nâng cao',
    text: 'Critical thinking enables professionals to evaluate complex arguments.',
    meaning: 'Tư duy phản biện giúp người đi làm đánh giá các lập luận phức tạp.',
    tip: 'Phát âm rõ âm /θ/ trong "thinking" và trọng âm "e-VAL-u-ate".',
  },
  {
    id: 'pron-12',
    level: 'Nâng cao',
    text: 'Consistent effort over time produces remarkable fluency in English.',
    meaning: 'Nỗ lực bền bỉ theo thời gian tạo nên sự lưu loát đáng kinh ngạc trong tiếng Anh.',
    tip: 'Chú ý âm cuối /t/ ở "consistent", "effort" và trọng âm "re-MARK-a-ble".',
  },
];

export const SEED_HONOR_STUDENTS = [
  {
    id: 'honor-1',
    name: 'Nguyễn Minh Anh',
    avatarUrl: '/avatars/avatar-1.svg',
    className: 'IELTS Intensive K42',
    courseTitle: 'Luyện Thi IELTS 6.5+',
    score: '9.6 / 10',
    rank: 1,
    achievement: 'Top 1 Kỳ thi Thử IELTS & Streak 45 ngày liên tiếp',
    order: 1,
  },
  {
    id: 'honor-2',
    name: 'Trần Quốc Bảo',
    avatarUrl: '/avatars/avatar-2.svg',
    className: 'Giao tiếp Phản xạ AI - C08',
    courseTitle: 'Tiếng Anh Giao Tiếp (ELSA Style)',
    score: '9.4 / 10',
    rank: 2,
    achievement: 'Phát âm AI đạt 96% chuẩn Anh - Mỹ',
    order: 2,
  },
  {
    id: 'honor-3',
    name: 'Lê Hoàng Thảo',
    avatarUrl: '/avatars/avatar-3.svg',
    className: 'IELTS Writing Task 2 Workshop',
    courseTitle: 'Luyện Thi IELTS 6.5+',
    score: '9.2 / 10',
    rank: 3,
    achievement: 'Bài luận Academic xuất sắc nhất tháng',
    order: 3,
  },
  {
    id: 'honor-4',
    name: 'Phạm Đức Mạnh',
    avatarUrl: '/avatars/avatar-4.svg',
    className: 'IELTS Intensive K42',
    courseTitle: 'Luyện Thi IELTS 6.5+',
    score: '8.9 / 10',
    rank: 4,
    achievement: 'Hoàn thành 100% bài tập về nhà đúng hạn',
    order: 4,
  },
  {
    id: 'honor-5',
    name: 'Võ Thị Thu Hà',
    avatarUrl: '/avatars/avatar-5.svg',
    className: 'Giao tiếp Phản xạ AI - C08',
    courseTitle: 'Tiếng Anh Doanh Nghiệp (Axcela Style)',
    score: '8.8 / 10',
    rank: 5,
    achievement: 'Thuyết trình Business English ấn tượng',
    order: 5,
  },
  {
    id: 'honor-6',
    name: 'Đặng Khánh Ngân',
    avatarUrl: '/avatars/avatar-6.svg',
    className: 'IELTS Writing Task 2 Workshop',
    courseTitle: 'Tiếng Anh Thiếu Nhi (ILA Style)',
    score: '8.7 / 10',
    rank: 6,
    achievement: 'Học viên tiến bộ nhanh nhất khóa',
    order: 6,
  },
];

export const SEED_LESSON_PLANS = [
  {
    id: 'lesson-demo-1',
    title: 'Unit 4: IELTS Writing Task 2 — Environment & Urbanization',
    classId: 'class-ielts-workshop',
    className: 'IELTS Writing Task 2 Workshop',
    lessonDate: '2026-12-28',
    objectives: 'Học viên nắm vững cấu trúc bài nghị luận Cause & Solution, sử dụng thành thạo 10 collocations chủ đề Môi trường.',
    content:
      '1. Khởi động (10p): Thảo luận nhanh vấn đề rác thải nhựa tại TP.HCM.\n2. Trọng tâm ngữ pháp & từ vựng (25p): Collocations (carbon footprint, renewable energy, strict regulations).\n3. Thực hành viết mở bài & 1 đoạn thân bài (35p).\n4. Chữa bài mẫu trực tiếp & giải đáp (20p).',
    homeworkNote: 'Hoàn thành bài viết 250 từ trên LMS trước ngày 30/12.',
    teacherId: 'seed-teacher-david',
    teacherName: 'Mr. David Nguyen (IELTS 8.5)',
    createdAt: '2026-12-25T08:00:00.000Z',
    updatedAt: '2026-12-25T08:00:00.000Z',
  },
];


