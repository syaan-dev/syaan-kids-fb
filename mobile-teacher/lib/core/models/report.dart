class DailyReport {
  final String id;
  final String childId;
  final String? firstName;
  final String? lastName;
  final String? authorName;
  final String? mood;
  final String? notes;
  final String? photoPath;
  final String date;
  final String createdAt;

  const DailyReport({
    required this.id,
    required this.childId,
    this.firstName,
    this.lastName,
    this.authorName,
    this.mood,
    this.notes,
    this.photoPath,
    required this.date,
    required this.createdAt,
  });

  String get childName {
    final f = firstName ?? '';
    final l = lastName ?? '';
    return '$f $l'.trim().isEmpty ? 'Child' : '$f $l'.trim();
  }

  String get moodEmoji {
    switch (mood?.toLowerCase()) {
      case 'happy':
        return '😊';
      case 'sad':
        return '😢';
      case 'excited':
        return '🤩';
      case 'tired':
        return '😴';
      case 'sick':
        return '🤒';
      default:
        return '😊';
    }
  }

  factory DailyReport.fromJson(Map<String, dynamic> json) => DailyReport(
        id: json['id'] as String,
        childId: json['childId'] as String,
        firstName: json['firstName'] as String?,
        lastName: json['lastName'] as String?,
        authorName: json['authorName'] as String?,
        mood: json['mood'] as String?,
        notes: json['notes'] as String?,
        photoPath: json['photoPath'] as String?,
        date: (json['date'] as String? ?? json['reportDate'] as String? ?? '')
            .substring(0, 10),
        createdAt: json['createdAt'] as String? ?? '',
      );
}

class Announcement {
  final String id;
  final String title;
  final String body;
  final String createdAt;

  const Announcement({
    required this.id,
    required this.title,
    required this.body,
    required this.createdAt,
  });

  factory Announcement.fromJson(Map<String, dynamic> json) => Announcement(
        id: json['id'] as String,
        title: json['title'] as String? ?? '',
        body: json['body'] as String? ?? '',
        createdAt: json['createdAt'] as String? ?? '',
      );
}
