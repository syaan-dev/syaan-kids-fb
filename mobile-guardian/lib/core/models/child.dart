class Child {
  final String id;
  final String firstName;
  final String lastName;
  final String? dob;
  final String? allergies;
  final String? classId;
  final String? className;

  const Child({
    required this.id,
    required this.firstName,
    required this.lastName,
    this.dob,
    this.allergies,
    this.classId,
    this.className,
  });

  String get fullName => '$firstName $lastName'.trim();

  factory Child.fromJson(Map<String, dynamic> json) => Child(
        id: json['id'] as String,
        firstName: json['firstName'] as String? ?? '',
        lastName: json['lastName'] as String? ?? '',
        dob: json['dob'] as String?,
        allergies: json['allergies'] as String?,
        classId: json['classId'] as String?,
        className: json['className'] as String?,
      );

  int? get ageInYears {
    if (dob == null) return null;
    final birth = DateTime.tryParse(dob!);
    if (birth == null) return null;
    final now = DateTime.now();
    int age = now.year - birth.year;
    if (now.month < birth.month ||
        (now.month == birth.month && now.day < birth.day)) {
      age--;
    }
    return age;
  }

  String get initials {
    final f = firstName.isNotEmpty ? firstName[0].toUpperCase() : '';
    final l = lastName.isNotEmpty ? lastName[0].toUpperCase() : '';
    return '$f$l';
  }
}
