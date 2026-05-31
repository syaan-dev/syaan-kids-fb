class Attendance {
  final String id;
  final String childId;
  final String date;
  final String status; // present | absent | late
  final String? checkInTime;
  final String? checkOutTime;
  final String? absenceReason;
  final String? markedBy;

  const Attendance({
    required this.id,
    required this.childId,
    required this.date,
    required this.status,
    this.checkInTime,
    this.checkOutTime,
    this.absenceReason,
    this.markedBy,
  });

  factory Attendance.fromJson(Map<String, dynamic> json) => Attendance(
        id: json['id'] as String,
        childId: json['childId'] as String,
        date: (json['date'] as String).substring(0, 10),
        status: json['status'] as String,
        checkInTime: json['checkInTime'] as String?,
        checkOutTime: json['checkOutTime'] as String?,
        absenceReason: json['absenceReason'] as String?,
        markedBy: json['markedBy'] as String?,
      );

  bool get isPresent => status == 'present';
  bool get isAbsent => status == 'absent';
  bool get isLate => status == 'late';
  bool get isCheckedOut => checkOutTime != null;
}
