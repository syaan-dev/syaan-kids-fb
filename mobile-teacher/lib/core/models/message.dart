class Message {
  final String id;
  final String? fromId;
  final String? fromName;
  final String subject;
  final String body;
  final String createdAt;
  final bool isRead;

  const Message({
    required this.id,
    this.fromId,
    this.fromName,
    required this.subject,
    required this.body,
    required this.createdAt,
    required this.isRead,
  });

  factory Message.fromJson(Map<String, dynamic> json) {
    final recipients = (json['recipients'] as List<dynamic>?) ?? [];
    final read = recipients.isNotEmpty && recipients.first['readAt'] != null;
    return Message(
      id: json['id'] as String,
      fromId: json['fromId'] as String?,
      fromName: json['fromName'] as String?,
      subject: (json['subject'] as String?) ?? '(no subject)',
      body: (json['body'] as String?) ?? '',
      createdAt: json['createdAt'] as String? ?? '',
      isRead: read,
    );
  }
}
