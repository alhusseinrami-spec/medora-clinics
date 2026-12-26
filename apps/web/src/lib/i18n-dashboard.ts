// Dashboard home: greeting, stat tiles, the week's bookings chart and today's team.
export const DASH: Record<'en' | 'fr' | 'ar', Record<string, string>> = {
  en: {
    goodMorning: 'Good morning', goodAfternoon: 'Good afternoon', goodEvening: 'Good evening',
    todaysAppointmentsTile: "Today's appointments", completedOf: '{done} of {total} seen', waitingNow: 'Waiting now', noShowsToday: 'No-shows today',
    incomeThisWeek: 'Income this week', vsLastWeek: 'vs. same days last week', sameAsLastWeek: 'Same as last week',
    bookingsThisWeek: 'Bookings this week', bookingsTotal: '{n} this week', busiestDay: 'Busiest: {day}', noBookingsWeek: 'No bookings this week yet.',
    teamToday: 'Team today', inToday: 'In today', withPatient: 'With a patient', offToday: 'Off today', apptsShort: '{n} appts', noDoctors: 'No doctors in this workspace yet.',
    dayProgress: "Today's progress", nobodyWaiting: 'Nobody waiting',
  },
  fr: {
    goodMorning: 'Bonjour', goodAfternoon: 'Bon après-midi', goodEvening: 'Bonsoir',
    todaysAppointmentsTile: 'Rendez-vous du jour', completedOf: '{done} sur {total} vus', waitingNow: 'En attente', noShowsToday: 'Absents du jour',
    incomeThisWeek: 'Encaissé cette semaine', vsLastWeek: 'vs. mêmes jours la semaine dernière', sameAsLastWeek: 'Comme la semaine dernière',
    bookingsThisWeek: 'Rendez-vous de la semaine', bookingsTotal: '{n} cette semaine', busiestDay: 'Jour le plus chargé : {day}', noBookingsWeek: 'Aucun rendez-vous cette semaine.',
    teamToday: "L'équipe aujourd'hui", inToday: 'Présent', withPatient: 'Avec un patient', offToday: 'Absent', apptsShort: '{n} rdv', noDoctors: 'Aucun médecin dans cet espace.',
    dayProgress: 'Avancement du jour', nobodyWaiting: 'Personne en attente',
  },
  ar: {
    goodMorning: 'صباح الخير', goodAfternoon: 'نهارك سعيد', goodEvening: 'مساء الخير',
    todaysAppointmentsTile: 'مواعيد اليوم', completedOf: 'تمت معاينة {done} من {total}', waitingNow: 'في الانتظار الآن', noShowsToday: 'لم يحضروا اليوم',
    incomeThisWeek: 'المقبوض هذا الأسبوع', vsLastWeek: 'مقارنة بالأيام نفسها من الأسبوع الماضي', sameAsLastWeek: 'مثل الأسبوع الماضي',
    bookingsThisWeek: 'حجوزات هذا الأسبوع', bookingsTotal: '{n} هذا الأسبوع', busiestDay: 'الأكثر ازدحامًا: {day}', noBookingsWeek: 'لا حجوزات هذا الأسبوع بعد.',
    teamToday: 'الفريق اليوم', inToday: 'موجود اليوم', withPatient: 'مع مريض', offToday: 'غائب اليوم', apptsShort: '{n} مواعيد', noDoctors: 'لا أطباء في مساحة العمل بعد.',
    dayProgress: 'تقدّم اليوم', nobodyWaiting: 'لا أحد في الانتظار',
  },
};
