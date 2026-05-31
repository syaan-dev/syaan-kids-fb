class Announcement {
  final String id;
  final String? authorName;
  final String title;
  final String body;
  final String audience; // all | guardians | educators
  final String createdAt;

  const Announcement({
    required this.id,
    this.authorName,
    required this.title,
    required this.body,
    required this.audience,
    required this.createdAt,
  });

  factory Announcement.fromJson(Map<String, dynamic> json) => Announcement(
        id: json['id'] as String,
        authorName: json['authorName'] as String?,
        title: json['title'] as String,
        body: json['body'] as String,
        audience: (json['audience'] as String?) ?? 'all',
        createdAt: json['createdAt'] as String? ?? '',
      );

  String get audienceLabel {
    switch (audience) {
      case 'guardians':
        return 'Guardians';
      case 'educators':
        return 'Educators';
      default:
        return 'Everyone';
    }
  }
}
