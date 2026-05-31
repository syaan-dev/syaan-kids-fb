import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../core/api/api_client.dart';

class AttendanceCalendarScreen extends StatefulWidget {
  const AttendanceCalendarScreen({super.key});

  @override
  State<AttendanceCalendarScreen> createState() =>
      AttendanceCalendarScreenState();
}

class AttendanceCalendarScreenState extends State<AttendanceCalendarScreen> {
  int _year = DateTime.now().year;
  int _month = DateTime.now().month;
  List<dynamic> _attendance = [];
  List<dynamic> _notices = [];
  List<dynamic> _children = [];
  String? _selectedChildId;
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _loadChildren();
  }

  Future<void> _loadChildren() async {
    final api = context.read<ApiClient>();
    try {
      final res = await api.get('/guardian/children');
      final children = res.data['children'] as List? ?? [];
      setState(() {
        _children = children;
        if (children.isNotEmpty) _selectedChildId = children[0]['id'];
      });
      _loadData();
    } catch (_) {
      setState(() => _loading = false);
    }
  }

  Future<void> _loadData() async {
    if (_selectedChildId == null) return;
    setState(() => _loading = true);
    final api = context.read<ApiClient>();
    final yearStr = _year.toString();
    final monthStr = _month.toString();

    // Load attendance and notices independently so one failure doesn't block the other
    List<dynamic> attendance = _attendance;
    List<dynamic> notices = _notices;

    try {
      final res = await api.get('/attendance/monthly', query: {
        'year': yearStr,
        'month': monthStr,
        'childId': _selectedChildId,
      });
      attendance = res.data['attendance'] as List? ?? [];
    } catch (_) {}

    try {
      final res = await api.get('/guardian/absences', query: {
        'year': yearStr,
        'month': monthStr,
        'childId': _selectedChildId,
      });
      notices = res.data['notices'] as List? ?? [];
    } catch (_) {}

    setState(() {
      _attendance = attendance;
      _notices = notices;
      _loading = false;
    });
  }

  void _prevMonth() {
    setState(() {
      if (_month == 1) {
        _month = 12;
        _year--;
      } else
        _month--;
    });
    _loadData();
  }

  void _nextMonth() {
    setState(() {
      if (_month == 12) {
        _month = 1;
        _year++;
      } else
        _month++;
    });
    _loadData();
  }

  /// Safely converts a MySQL DATE value (String or DateTime) to "YYYY-MM-DD".
  String _toDateStr(dynamic value) {
    if (value is DateTime) {
      return '${value.year}-${value.month.toString().padLeft(2, '0')}-${value.day.toString().padLeft(2, '0')}';
    }
    return value.toString().substring(0, 10);
  }

  String _getAttendanceStatus(int day) {
    final dateStr =
        '$_year-${_month.toString().padLeft(2, '0')}-${day.toString().padLeft(2, '0')}';
    final record = _attendance
        .where((a) => _toDateStr(a['date']) == dateStr)
        .toList();
    if (record.isEmpty) return 'none';
    return record.first['status'] ?? 'none';
  }

  /// Returns the notice that covers a given day, or null.
  Map<String, dynamic>? _getNotice(int day) {
    final date = DateTime(_year, _month, day);
    for (final n in _notices) {
      final start = DateTime.parse(_toDateStr(n['startDate']));
      final end = DateTime.parse(_toDateStr(n['endDate']));
      if (!date.isBefore(start) && !date.isAfter(end)) return n;
    }
    return null;
  }

  void _onDayTapped(int day) {
    final notice = _getNotice(day);
    final attStatus = _getAttendanceStatus(day);

    if (notice != null) {
      _showNoticeDetails(notice);
    } else if (attStatus == 'none') {
      // Allow reporting for any day with no school attendance record (past or future)
      showAddNoticeSheet(initialDate: DateTime(_year, _month, day));
    }
  }

  void _showNoticeDetails(Map<String, dynamic> notice) {
    final type = notice['type'] as String;
    final start = _toDateStr(notice['startDate']);
    final end = _toDateStr(notice['endDate']);
    final reason = notice['reason'] as String?;

    showModalBottomSheet(
      context: context,
      shape: const RoundedRectangleBorder(
          borderRadius: BorderRadius.vertical(top: Radius.circular(16))),
      builder: (_) => Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(children: [
              Icon(type == 'vacation' ? Icons.beach_access : Icons.sick,
                  color: type == 'vacation' ? Colors.blue : Colors.purple),
              const SizedBox(width: 8),
              Text(type == 'vacation' ? 'Vacation Notice' : 'Absence Notice',
                  style: Theme.of(context).textTheme.titleMedium),
            ]),
            const SizedBox(height: 12),
            Text(start == end ? 'Date: $start' : 'From $start to $end',
                style: const TextStyle(fontSize: 14)),
            if (reason != null && reason.isNotEmpty) ...[
              const SizedBox(height: 6),
              Text('Reason: $reason', style: const TextStyle(fontSize: 14)),
            ],
            const SizedBox(height: 20),
            SizedBox(
              width: double.infinity,
              child: OutlinedButton.icon(
                icon: const Icon(Icons.delete_outline, color: Colors.red),
                label: const Text('Cancel Notice',
                    style: TextStyle(color: Colors.red)),
                onPressed: () async {
                  Navigator.pop(context);
                  await _cancelNotice(notice['id'] as String);
                },
              ),
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _cancelNotice(String noticeId) async {
    final api = context.read<ApiClient>();
    try {
      final res = await api.delete('/guardian/absences/$noticeId');
      if (res.statusCode == 200) {
        if (mounted) {
          ScaffoldMessenger.of(context)
              .showSnackBar(const SnackBar(content: Text('Notice cancelled')));
          _loadData();
        }
      } else {
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
              const SnackBar(content: Text('Failed to cancel notice')));
        }
      }
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('Failed to cancel notice')));
      }
    }
  }

  void showAddNoticeSheet({DateTime? initialDate}) {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(
          borderRadius: BorderRadius.vertical(top: Radius.circular(16))),
      builder: (_) => _AddNoticeSheet(
        children: _children,
        selectedChildId: _selectedChildId,
        initialDate: initialDate,
        onSubmit: (childId, type, start, end, reason) async {
          Navigator.pop(context);
          await _submitNotice(childId, type, start, end, reason);
        },
      ),
    );
  }

  Future<void> _submitNotice(String childId, String type, String start,
      String end, String? reason) async {
    final api = context.read<ApiClient>();
    try {
      final res = await api.post('/guardian/absences', data: {
        'childId': childId,
        'type': type,
        'startDate': start,
        'endDate': end,
        if (reason != null && reason.isNotEmpty) 'reason': reason,
      });
      if ((res.statusCode ?? 0) == 201) {
        if (mounted) {
          ScaffoldMessenger.of(context)
              .showSnackBar(const SnackBar(content: Text('Notice submitted')));
          _loadData();
        }
      } else {
        if (mounted) {
          final msg = res.data?['error'] ?? 'Failed to submit notice';
          ScaffoldMessenger.of(context)
              .showSnackBar(SnackBar(content: Text(msg)));
        }
      }
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('Failed to submit notice')));
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final months = [
      'Jan',
      'Feb',
      'Mar',
      'Apr',
      'May',
      'Jun',
      'Jul',
      'Aug',
      'Sep',
      'Oct',
      'Nov',
      'Dec'
    ];
    final firstDay = DateTime(_year, _month, 1).weekday % 7;
    final daysInMonth = DateTime(_year, _month + 1, 0).day;

    return Column(
      children: [
            // Child selector
            if (_children.length > 1)
              Padding(
                padding: const EdgeInsets.all(12),
                child: DropdownButton<String>(
                  value: _selectedChildId,
                  isExpanded: true,
                  items: _children
                      .map((c) => DropdownMenuItem(
                            value: c['id'] as String,
                            child: Text('${c['firstName']} ${c['lastName']}'),
                          ))
                      .toList(),
                  onChanged: (v) {
                    setState(() => _selectedChildId = v);
                    _loadData();
                  },
                ),
              ),

            // Month navigation
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  IconButton(
                      onPressed: _prevMonth,
                      icon: const Icon(Icons.chevron_left)),
                  Text('${months[_month - 1]} $_year',
                      style: Theme.of(context).textTheme.titleMedium),
                  IconButton(
                      onPressed: _nextMonth,
                      icon: const Icon(Icons.chevron_right)),
                ],
              ),
            ),

            // Day headers
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 12),
              child: Row(
                children: ['S', 'M', 'T', 'W', 'T', 'F', 'S']
                    .map((d) => Expanded(
                          child: Center(
                            child: Text(d,
                                style: const TextStyle(
                                    fontWeight: FontWeight.bold,
                                    fontSize: 12,
                                    color: Colors.grey)),
                          ),
                        ))
                    .toList(),
              ),
            ),
            const SizedBox(height: 4),

            // Calendar grid
            if (_loading)
              const Expanded(child: Center(child: CircularProgressIndicator()))
            else
              Expanded(
                child: Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 12),
                  child: GridView.builder(
                    gridDelegate:
                        const SliverGridDelegateWithFixedCrossAxisCount(
                            crossAxisCount: 7),
                    itemCount: firstDay + daysInMonth,
                    itemBuilder: (context, index) {
                      if (index < firstDay) return const SizedBox();
                      final day = index - firstDay + 1;
                      final attStatus = _getAttendanceStatus(day);
                      final notice = _getNotice(day);
                      final today = DateTime.now();
                      final isToday = day == today.day &&
                          _month == today.month &&
                          _year == today.year;
                      final isFutureOrToday = !DateTime(_year, _month, day)
                          .isBefore(
                              DateTime(today.year, today.month, today.day));

                      Color bgColor;
                      Widget? badge;

                      if (notice != null) {
                        bgColor = notice['type'] == 'vacation'
                            ? Colors.blue.shade100
                            : Colors.purple.shade100;
                        badge = Positioned(
                          top: 2,
                          right: 2,
                          child: Icon(
                            notice['type'] == 'vacation'
                                ? Icons.beach_access
                                : Icons.sick,
                            size: 8,
                            color: notice['type'] == 'vacation'
                                ? Colors.blue.shade700
                                : Colors.purple.shade700,
                          ),
                        );
                      } else {
                        switch (attStatus) {
                          case 'present':
                            bgColor = Colors.green.shade100;
                            break;
                          case 'absent':
                            bgColor = Colors.red.shade100;
                            break;
                          case 'late':
                            bgColor = Colors.orange.shade100;
                            break;
                          default:
                            bgColor = isFutureOrToday
                                ? Colors.grey.shade100
                                : Colors.grey.shade50;
                        }
                      }

                      return GestureDetector(
                        onTap: () => _onDayTapped(day),
                        child: Stack(
                          children: [
                            Container(
                              margin: const EdgeInsets.all(2),
                              decoration: BoxDecoration(
                                color: bgColor,
                                borderRadius: BorderRadius.circular(8),
                                border: isToday
                                    ? Border.all(color: Colors.indigo, width: 2)
                                    : null,
                              ),
                              child: Center(
                                child: Text(
                                  '$day',
                                  style: TextStyle(
                                    fontSize: 12,
                                    fontWeight: isToday
                                        ? FontWeight.bold
                                        : FontWeight.normal,
                                  ),
                                ),
                              ),
                            ),
                            if (badge != null) badge,
                          ],
                        ),
                      );
                    },
                  ),
                ),
              ),

            // Legend
            Padding(
              padding: const EdgeInsets.fromLTRB(12, 4, 12, 4),
              child: Wrap(
                alignment: WrapAlignment.center,
                spacing: 12,
                runSpacing: 4,
                children: [
                  _legendDot(Colors.green.shade100, 'Present'),
                  _legendDot(Colors.red.shade100, 'Absent'),
                  _legendDot(Colors.orange.shade100, 'Late'),
                  _legendDot(Colors.purple.shade100, 'Notice: Absent'),
                  _legendDot(Colors.blue.shade100, 'Notice: Vacation'),
                ],
              ),
            ),
            const SizedBox(height: 8),
          ],
        );
  }

  Widget _legendDot(Color color, String label) {
    return Row(mainAxisSize: MainAxisSize.min, children: [
      Container(
          width: 14,
          height: 14,
          decoration: BoxDecoration(
              color: color, borderRadius: BorderRadius.circular(4))),
      const SizedBox(width: 4),
      Text(label, style: const TextStyle(fontSize: 11)),
    ]);
  }
}

// ─── Add Notice Bottom Sheet ──────────────────────────────────────────────────

class _AddNoticeSheet extends StatefulWidget {
  final List<dynamic> children;
  final String? selectedChildId;
  final DateTime? initialDate;
  final Future<void> Function(
          String childId, String type, String start, String end, String? reason)
      onSubmit;

  const _AddNoticeSheet({
    required this.children,
    required this.selectedChildId,
    required this.onSubmit,
    this.initialDate,
  });

  @override
  State<_AddNoticeSheet> createState() => _AddNoticeSheetState();
}

class _AddNoticeSheetState extends State<_AddNoticeSheet> {
  late String? _childId;
  String _type = 'absent';
  late DateTime _startDate;
  late DateTime _endDate;
  final _reasonCtrl = TextEditingController();
  bool _submitting = false;

  @override
  void initState() {
    super.initState();
    _childId = widget.selectedChildId;
    final initial = widget.initialDate ?? DateTime.now();
    _startDate = initial;
    _endDate = initial;
  }

  @override
  void dispose() {
    _reasonCtrl.dispose();
    super.dispose();
  }

  Future<void> _pickDate({required bool isStart}) async {
    final picked = await showDatePicker(
      context: context,
      initialDate: isStart ? _startDate : _endDate,
      firstDate: DateTime.now().subtract(const Duration(days: 90)),
      lastDate: DateTime.now().add(const Duration(days: 365)),
    );
    if (picked == null) return;
    setState(() {
      if (isStart) {
        _startDate = picked;
        if (_endDate.isBefore(_startDate)) _endDate = _startDate;
      } else {
        _endDate = picked;
        if (_startDate.isAfter(_endDate)) _startDate = _endDate;
      }
    });
  }

  String _fmt(DateTime d) =>
      '${d.year}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: EdgeInsets.only(
          left: 20,
          right: 20,
          top: 20,
          bottom: MediaQuery.of(context).viewInsets.bottom + 20),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text('Report Absence / Vacation',
              style: Theme.of(context).textTheme.titleMedium),
          const SizedBox(height: 16),

          // Child selector
          if (widget.children.length > 1) ...[
            const Text('Child',
                style: TextStyle(fontSize: 13, color: Colors.grey)),
            const SizedBox(height: 4),
            DropdownButtonFormField<String>(
              value: _childId,
              decoration: const InputDecoration(
                  border: OutlineInputBorder(), isDense: true),
              items: widget.children
                  .map((c) => DropdownMenuItem(
                        value: c['id'] as String,
                        child: Text('${c['firstName']} ${c['lastName']}'),
                      ))
                  .toList(),
              onChanged: (v) => setState(() => _childId = v),
            ),
            const SizedBox(height: 12),
          ],

          // Type toggle
          const Text('Type',
              style: TextStyle(fontSize: 13, color: Colors.grey)),
          const SizedBox(height: 4),
          SegmentedButton<String>(
            segments: const [
              ButtonSegment(
                  value: 'absent',
                  label: Text('Absent'),
                  icon: Icon(Icons.sick)),
              ButtonSegment(
                  value: 'vacation',
                  label: Text('Vacation'),
                  icon: Icon(Icons.beach_access)),
            ],
            selected: {_type},
            onSelectionChanged: (s) => setState(() => _type = s.first),
          ),
          const SizedBox(height: 12),

          // Date range
          Row(children: [
            Expanded(
              child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text('Start Date',
                        style: TextStyle(fontSize: 13, color: Colors.grey)),
                    const SizedBox(height: 4),
                    OutlinedButton.icon(
                      onPressed: () => _pickDate(isStart: true),
                      icon: const Icon(Icons.calendar_today, size: 16),
                      label: Text(_fmt(_startDate)),
                    ),
                  ]),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text('End Date',
                        style: TextStyle(fontSize: 13, color: Colors.grey)),
                    const SizedBox(height: 4),
                    OutlinedButton.icon(
                      onPressed: () => _pickDate(isStart: false),
                      icon: const Icon(Icons.calendar_today, size: 16),
                      label: Text(_fmt(_endDate)),
                    ),
                  ]),
            ),
          ]),
          const SizedBox(height: 12),

          // Reason
          const Text('Reason (optional)',
              style: TextStyle(fontSize: 13, color: Colors.grey)),
          const SizedBox(height: 4),
          TextField(
            controller: _reasonCtrl,
            maxLines: 2,
            decoration: const InputDecoration(
              border: OutlineInputBorder(),
              hintText: 'e.g. family trip, doctor visit…',
              isDense: true,
            ),
          ),
          const SizedBox(height: 16),

          SizedBox(
            width: double.infinity,
            child: ElevatedButton(
              onPressed: _submitting || _childId == null
                  ? null
                  : () async {
                      setState(() => _submitting = true);
                      await widget.onSubmit(
                        _childId!,
                        _type,
                        _fmt(_startDate),
                        _fmt(_endDate),
                        _reasonCtrl.text.trim().isEmpty
                            ? null
                            : _reasonCtrl.text.trim(),
                      );
                    },
              child: _submitting
                  ? const SizedBox(
                      width: 18,
                      height: 18,
                      child: CircularProgressIndicator(strokeWidth: 2))
                  : const Text('Submit Notice'),
            ),
          ),
        ],
      ),
    );
  }
}
