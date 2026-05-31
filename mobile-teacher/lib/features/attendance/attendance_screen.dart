import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:intl/intl.dart';
import '../../core/api/api_client.dart';
import '../../core/models/child.dart';
import '../../core/models/attendance.dart';

class AttendanceScreen extends StatefulWidget {
  const AttendanceScreen({super.key});

  @override
  State<AttendanceScreen> createState() => _AttendanceScreenState();
}

class _AttendanceScreenState extends State<AttendanceScreen> {
  List<Child> _children = [];
  Map<String, Attendance> _attendanceMap = {};
  bool _loading = true;
  String? _error;
  DateTime _selectedDate = DateTime.now();

  @override
  void initState() {
    super.initState();
    _load();
  }

  String get _dateStr => DateFormat('yyyy-MM-dd').format(_selectedDate);
  bool get _isToday {
    final now = DateTime.now();
    return _selectedDate.year == now.year &&
        _selectedDate.month == now.month &&
        _selectedDate.day == now.day;
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    final api = context.read<ApiClient>();
    try {
      final results = await Future.wait([
        api.get('/api/educator/children'),
        api.get('/api/attendance', query: {'date': _dateStr}),
      ]);

      for (final r in results) {
        if ((r.statusCode ?? 0) < 200 || (r.statusCode ?? 0) >= 300) {
          throw Exception('HTTP ${r.statusCode}');
        }
      }

      final children = (results[0].data['children'] as List<dynamic>? ?? [])
          .map((j) => Child.fromJson(j as Map<String, dynamic>))
          .toList();

      final map = <String, Attendance>{};
      for (final j in (results[1].data['attendance'] as List<dynamic>? ?? [])) {
        final att = Attendance.fromJson(j as Map<String, dynamic>);
        map[att.childId] = att;
      }

      setState(() {
        _children = children;
        _attendanceMap = map;
        _loading = false;
      });
    } catch (e) {
      setState(() {
        _error = 'Failed to load attendance data.';
        _loading = false;
      });
    }
  }

  Future<void> _markAttendance(Child child, String status,
      {String? reason}) async {
    final api = context.read<ApiClient>();
    final existing = _attendanceMap[child.id];
    try {
      if (existing == null) {
        await api.post('/api/attendance', data: {
          'childId': child.id,
          'date': _dateStr,
          'status': status,
          if (reason != null) 'absenceReason': reason,
        });
      } else {
        await api.patch('/api/attendance/${existing.id}', data: {
          'status': status,
          if (reason != null) 'absenceReason': reason,
        });
      }
      await _load();
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Failed to update attendance.')),
        );
      }
    }
  }

  Future<void> _checkOut(Child child) async {
    final api = context.read<ApiClient>();
    final existing = _attendanceMap[child.id];
    if (existing == null) return;
    try {
      await api.patch('/api/attendance/${existing.id}', data: {
        'checkOutTime': DateFormat('HH:mm').format(DateTime.now()),
      });
      await _load();
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Failed to record check-out.')),
        );
      }
    }
  }

  Future<void> _showAbsentDialog(Child child) async {
    final reasonCtrl = TextEditingController();
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text('Mark ${child.firstName} as absent'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text('Reason (optional):',
                style: TextStyle(fontWeight: FontWeight.w500)),
            const SizedBox(height: 8),
            TextField(
              controller: reasonCtrl,
              autofocus: true,
              decoration: const InputDecoration(
                hintText: 'e.g. Sick, Family event…',
              ),
            ),
          ],
        ),
        actions: [
          TextButton(
              onPressed: () => Navigator.pop(ctx, false),
              child: const Text('Cancel')),
          FilledButton(
            onPressed: () => Navigator.pop(ctx, true),
            style: FilledButton.styleFrom(backgroundColor: Colors.red),
            child: const Text('Mark Absent'),
          ),
        ],
      ),
    );

    if (confirmed == true && mounted) {
      await _markAttendance(child, 'absent',
          reason:
              reasonCtrl.text.trim().isEmpty ? null : reasonCtrl.text.trim());
    }
    reasonCtrl.dispose();
  }

  Future<void> _pickDate() async {
    final picked = await showDatePicker(
      context: context,
      initialDate: _selectedDate,
      firstDate: DateTime.now().subtract(const Duration(days: 90)),
      lastDate: DateTime.now(),
    );
    if (picked != null && mounted) {
      setState(() => _selectedDate = picked);
      await _load();
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;

    return Scaffold(
      body: Column(
        children: [
          // Date selector strip
          Container(
            color: Colors.white,
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
            child: Row(
              children: [
                InkWell(
                  onTap: _pickDate,
                  borderRadius: BorderRadius.circular(10),
                  child: Container(
                    padding:
                        const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
                    decoration: BoxDecoration(
                      color: cs.primaryContainer,
                      borderRadius: BorderRadius.circular(10),
                    ),
                    child: Row(
                      children: [
                        Icon(Icons.calendar_today, size: 16, color: cs.primary),
                        const SizedBox(width: 8),
                        Text(
                          _isToday
                              ? 'Today · ${DateFormat('MMM d').format(_selectedDate)}'
                              : DateFormat('EEE, MMM d').format(_selectedDate),
                          style: TextStyle(
                              color: cs.primary, fontWeight: FontWeight.w600),
                        ),
                      ],
                    ),
                  ),
                ),
                const Spacer(),
                // Summary chips
                _SummaryChip(
                  label:
                      '${_attendanceMap.values.where((a) => a.isPresent).length} in',
                  color: Colors.green,
                ),
                const SizedBox(width: 6),
                _SummaryChip(
                  label:
                      '${_attendanceMap.values.where((a) => a.isAbsent).length} absent',
                  color: Colors.red,
                ),
              ],
            ),
          ),
          const Divider(height: 1),

          // Roster
          if (_loading)
            const Expanded(child: Center(child: CircularProgressIndicator()))
          else if (_error != null)
            Expanded(
              child: Center(
                child: Column(mainAxisSize: MainAxisSize.min, children: [
                  const Icon(Icons.error_outline, size: 48, color: Colors.grey),
                  const SizedBox(height: 8),
                  Text(_error!, style: const TextStyle(color: Colors.grey)),
                  const SizedBox(height: 16),
                  FilledButton(onPressed: _load, child: const Text('Retry')),
                ]),
              ),
            )
          else if (_children.isEmpty)
            const Expanded(
              child: Center(
                child: Text('No children in your class.',
                    style: TextStyle(color: Colors.grey)),
              ),
            )
          else
            Expanded(
              child: RefreshIndicator(
                onRefresh: _load,
                child: ListView.builder(
                  padding: const EdgeInsets.all(12),
                  itemCount: _children.length,
                  itemBuilder: (ctx, i) {
                    final child = _children[i];
                    final att = _attendanceMap[child.id];
                    return _AttendanceCard(
                      child: child,
                      attendance: att,
                      isToday: _isToday,
                      onCheckIn: () => _markAttendance(child, 'present'),
                      onCheckOut: () => _checkOut(child),
                      onMarkAbsent: () => _showAbsentDialog(child),
                      onMarkLate: () => _markAttendance(child, 'late'),
                      onUndo: () => _markAttendance(child, 'present'),
                    );
                  },
                ),
              ),
            ),
        ],
      ),
    );
  }
}

class _SummaryChip extends StatelessWidget {
  final String label;
  final Color color;
  const _SummaryChip({required this.label, required this.color});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: color.withOpacity(0.1),
        borderRadius: BorderRadius.circular(20),
      ),
      child: Text(label,
          style: TextStyle(
              color: color, fontSize: 12, fontWeight: FontWeight.w600)),
    );
  }
}

class _AttendanceCard extends StatelessWidget {
  final Child child;
  final Attendance? attendance;
  final bool isToday;
  final VoidCallback onCheckIn;
  final VoidCallback onCheckOut;
  final VoidCallback onMarkAbsent;
  final VoidCallback onMarkLate;
  final VoidCallback onUndo;

  const _AttendanceCard({
    required this.child,
    this.attendance,
    required this.isToday,
    required this.onCheckIn,
    required this.onCheckOut,
    required this.onMarkAbsent,
    required this.onMarkLate,
    required this.onUndo,
  });

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final att = attendance;

    Color borderColor = const Color(0xFFCCFBF1);
    String statusLabel = 'Not marked';
    Color statusColor = Colors.grey.shade400;
    IconData statusIcon = Icons.radio_button_unchecked;

    if (att != null) {
      if (att.isPresent) {
        statusLabel = att.isCheckedOut ? 'Checked out' : 'Present';
        statusColor = Colors.green;
        statusIcon = att.isCheckedOut ? Icons.exit_to_app : Icons.check_circle;
        borderColor = Colors.green.shade100;
      } else if (att.isAbsent) {
        statusLabel = 'Absent';
        statusColor = Colors.red;
        statusIcon = Icons.cancel;
        borderColor = Colors.red.shade100;
      } else if (att.isLate) {
        statusLabel = 'Late';
        statusColor = Colors.orange;
        statusIcon = Icons.watch_later;
        borderColor = Colors.orange.shade100;
      }
    }

    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: borderColor, width: 1.5),
      ),
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Column(
          children: [
            Row(
              children: [
                CircleAvatar(
                  radius: 22,
                  backgroundColor: cs.primaryContainer,
                  child: Text(child.initials,
                      style: TextStyle(
                          fontWeight: FontWeight.bold,
                          color: cs.onPrimaryContainer)),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(child.fullName,
                          style: const TextStyle(fontWeight: FontWeight.w600)),
                      if (att?.checkInTime != null)
                        Text(
                          'In: ${att!.checkInTime}' +
                              (att.checkOutTime != null
                                  ? '  ·  Out: ${att.checkOutTime}'
                                  : ''),
                          style:
                              const TextStyle(fontSize: 11, color: Colors.grey),
                        ),
                      if (att?.absenceReason?.isNotEmpty == true)
                        Text('Reason: ${att!.absenceReason}',
                            style: const TextStyle(
                                fontSize: 11, color: Colors.red)),
                    ],
                  ),
                ),
                Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(statusIcon, color: statusColor, size: 16),
                    const SizedBox(width: 4),
                    Text(statusLabel,
                        style: TextStyle(
                            color: statusColor,
                            fontSize: 12,
                            fontWeight: FontWeight.w500)),
                  ],
                ),
              ],
            ),

            // Action buttons — only for today (or past edits allowed too)
            if (isToday) ...[
              const SizedBox(height: 10),
              const Divider(height: 1),
              const SizedBox(height: 8),
              Row(
                children: [
                  if (att == null || att.isAbsent || att.isLate) ...[
                    _ActionBtn(
                      label: 'Check In',
                      icon: Icons.login,
                      color: Colors.green,
                      onTap: onCheckIn,
                    ),
                    const SizedBox(width: 8),
                  ],
                  if (att != null && att.isPresent && !att.isCheckedOut) ...[
                    _ActionBtn(
                      label: 'Check Out',
                      icon: Icons.logout,
                      color: Colors.blue,
                      onTap: onCheckOut,
                    ),
                    const SizedBox(width: 8),
                  ],
                  if (att == null || att.isPresent) ...[
                    _ActionBtn(
                      label: 'Absent',
                      icon: Icons.person_off_outlined,
                      color: Colors.red,
                      onTap: onMarkAbsent,
                    ),
                    const SizedBox(width: 8),
                    _ActionBtn(
                      label: 'Late',
                      icon: Icons.watch_later_outlined,
                      color: Colors.orange,
                      onTap: onMarkLate,
                    ),
                  ],
                  if (att != null && att.isAbsent) ...[
                    _ActionBtn(
                      label: 'Undo',
                      icon: Icons.undo,
                      color: Colors.grey,
                      onTap: onUndo,
                    ),
                  ],
                ],
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class _ActionBtn extends StatelessWidget {
  final String label;
  final IconData icon;
  final Color color;
  final VoidCallback onTap;

  const _ActionBtn({
    required this.label,
    required this.icon,
    required this.color,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(8),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
        decoration: BoxDecoration(
          color: color.withOpacity(0.1),
          borderRadius: BorderRadius.circular(8),
          border: Border.all(color: color.withOpacity(0.3)),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(icon, color: color, size: 14),
            const SizedBox(width: 4),
            Text(label,
                style: TextStyle(
                    color: color, fontSize: 12, fontWeight: FontWeight.w600)),
          ],
        ),
      ),
    );
  }
}
