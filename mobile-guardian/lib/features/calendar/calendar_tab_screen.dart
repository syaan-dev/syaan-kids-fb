import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../core/api/api_client.dart';
import 'events_screen.dart';
import 'schedule_screen.dart';
import 'holidays_screen.dart';
import 'attendance_calendar_screen.dart';

class CalendarTabScreen extends StatefulWidget {
  const CalendarTabScreen({super.key});

  @override
  State<CalendarTabScreen> createState() => _CalendarTabScreenState();
}

class _CalendarTabScreenState extends State<CalendarTabScreen>
    with SingleTickerProviderStateMixin {
  late final TabController _tabController;
  final _attendanceKey = GlobalKey<AttendanceCalendarScreenState>();

  @override
  void initState() {
    super.initState();
    _tabController = TabController(length: 4, vsync: this);
    _tabController.addListener(() => setState(() {}));
  }

  @override
  void dispose() {
    _tabController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final onAttendanceTab = _tabController.index == 0;

    return Scaffold(
      appBar: AppBar(
        title: const Text('Calendar'),
        bottom: TabBar(
          controller: _tabController,
          isScrollable: true,
          tabs: const [
            Tab(icon: Icon(Icons.calendar_month), text: 'Attendance'),
            Tab(icon: Icon(Icons.event), text: 'Events'),
            Tab(icon: Icon(Icons.schedule), text: 'Timetable'),
            Tab(icon: Icon(Icons.beach_access), text: 'Holidays'),
          ],
        ),
      ),
      body: TabBarView(
        controller: _tabController,
        children: [
          AttendanceCalendarScreen(key: _attendanceKey),
          const EventsScreen(),
          const ScheduleScreen(),
          const HolidaysScreen(),
        ],
      ),
      floatingActionButton: onAttendanceTab
          ? FloatingActionButton.extended(
              onPressed: () =>
                  _attendanceKey.currentState?.showAddNoticeSheet(),
              icon: const Icon(Icons.add),
              label: const Text('Report Absence'),
            )
          : null,
    );
  }
}
