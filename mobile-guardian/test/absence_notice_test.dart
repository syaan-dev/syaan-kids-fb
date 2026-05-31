import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:provider/provider.dart';
import 'package:syaan_kids/core/api/api_client.dart';
import 'package:syaan_kids/features/calendar/attendance_calendar_screen.dart';

// ─── Fake API client ──────────────────────────────────────────────────────────

class _Call {
  final String method;
  final String path;
  final Map<String, dynamic>? query;
  final dynamic data;
  _Call(this.method, this.path, {this.query, this.data});
}

class FakeApiClient extends ApiClient {
  final List<_Call> calls = [];

  /// Registered responses keyed by "$METHOD $path".
  /// If not found, returns a 200 empty body.
  final Map<String, Response> _responses = {};

  FakeApiClient() : super();

  void mockGet(String path, Map<String, dynamic> body, {int status = 200}) =>
      _responses['GET $path'] = _resp(body, status);

  void mockPost(String path, Map<String, dynamic> body, {int status = 201}) =>
      _responses['POST $path'] = _resp(body, status);

  void mockDelete(String path, Map<String, dynamic> body, {int status = 200}) =>
      _responses['DELETE $path'] = _resp(body, status);

  static Response _resp(dynamic body, int status) => Response(
        data: body,
        statusCode: status,
        requestOptions: RequestOptions(path: ''),
      );

  @override
  Future<Response> get(String path, {Map<String, dynamic>? query}) async {
    calls.add(_Call('GET', path, query: query));
    return _responses['GET $path'] ?? _resp({}, 200);
  }

  @override
  Future<Response> post(String path, {dynamic data}) async {
    calls.add(_Call('POST', path, data: data));
    return _responses['POST $path'] ?? _resp({}, 201);
  }

  @override
  Future<Response> delete(String path) async {
    calls.add(_Call('DELETE', path));
    return _responses['DELETE $path'] ?? _resp({'ok': true}, 200);
  }
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const _child = {
  'id': 'child-1',
  'firstName': 'Emma',
  'lastName': 'Smith',
};

const _notice = {
  'id': 'notice-1',
  'childId': 'child-1',
  'type': 'absent',
  'startDate': '2026-06-10',
  'endDate': '2026-06-10',
  'reason': 'Fever',
};

Widget _wrap(Widget child, {required FakeApiClient api}) => MaterialApp(
      home: Provider<ApiClient>.value(
        value: api,
        child: Scaffold(body: child),
      ),
    );

FakeApiClient _defaultApi({
  List<dynamic> notices = const [],
  List<dynamic> attendance = const [],
}) {
  final api = FakeApiClient();
  api.mockGet('/guardian/children', {
    'children': [_child]
  });
  api.mockGet('/attendance/monthly', {'attendance': attendance});
  api.mockGet('/guardian/absences', {'notices': notices});
  return api;
}

// ─── Tests ────────────────────────────────────────────────────────────────────

void main() {
  group('AttendanceCalendarScreen – absence notices', () {
    testWidgets('shows calendar and Report Absence FAB after loading',
        (tester) async {
      final api = _defaultApi();
      await tester
          .pumpWidget(_wrap(const AttendanceCalendarScreen(), api: api));
      await tester.pumpAndSettle();

      expect(find.text('Report Absence'), findsOneWidget);
      // Day numbers rendered in the grid
      expect(find.text('1'), findsWidgets);
    });

    testWidgets('tapping FAB opens the add-notice bottom sheet',
        (tester) async {
      final api = _defaultApi();
      await tester
          .pumpWidget(_wrap(const AttendanceCalendarScreen(), api: api));
      await tester.pumpAndSettle();

      await tester.tap(find.text('Report Absence'));
      await tester.pumpAndSettle();

      expect(find.text('Report Absence / Vacation'), findsOneWidget);
      expect(find.text('Absent'), findsOneWidget);
      expect(find.text('Vacation'), findsOneWidget);
      expect(find.text('Submit Notice'), findsOneWidget);
    });

    testWidgets('bottom sheet has Start Date and End Date pickers',
        (tester) async {
      final api = _defaultApi();
      await tester
          .pumpWidget(_wrap(const AttendanceCalendarScreen(), api: api));
      await tester.pumpAndSettle();

      await tester.tap(find.text('Report Absence'));
      await tester.pumpAndSettle();

      expect(find.text('Start Date'), findsOneWidget);
      expect(find.text('End Date'), findsOneWidget);
    });

    testWidgets('submitting notice calls POST /guardian/absences',
        (tester) async {
      final api = _defaultApi();
      api.mockPost('/guardian/absences', {'notice': _notice});

      await tester
          .pumpWidget(_wrap(const AttendanceCalendarScreen(), api: api));
      await tester.pumpAndSettle();

      await tester.tap(find.text('Report Absence'));
      await tester.pumpAndSettle();

      await tester.tap(find.text('Submit Notice'));
      await tester.pumpAndSettle();

      final postCalls = api.calls.where((c) => c.method == 'POST').toList();
      expect(postCalls.length, 1);
      expect(postCalls.first.path, '/guardian/absences');

      final body = postCalls.first.data as Map<String, dynamic>;
      expect(body['childId'], 'child-1');
      expect(body['type'], isIn(['absent', 'vacation']));
      expect(body['startDate'], isNotNull);
      expect(body['endDate'], isNotNull);
    });

    testWidgets('successful submission shows "Notice submitted" snackbar',
        (tester) async {
      final api = _defaultApi();
      api.mockPost('/guardian/absences', {'notice': _notice}, status: 201);

      await tester
          .pumpWidget(_wrap(const AttendanceCalendarScreen(), api: api));
      await tester.pumpAndSettle();

      await tester.tap(find.text('Report Absence'));
      await tester.pumpAndSettle();

      await tester.tap(find.text('Submit Notice'));
      await tester.pumpAndSettle();

      expect(find.text('Notice submitted'), findsOneWidget);
    });

    testWidgets('failed submission shows error message from server',
        (tester) async {
      final api = _defaultApi();
      api.mockPost(
        '/guardian/absences',
        {'error': 'childId, startDate, endDate and type are required'},
        status: 400,
      );

      await tester
          .pumpWidget(_wrap(const AttendanceCalendarScreen(), api: api));
      await tester.pumpAndSettle();

      await tester.tap(find.text('Report Absence'));
      await tester.pumpAndSettle();

      await tester.tap(find.text('Submit Notice'));
      await tester.pumpAndSettle();

      expect(
        find.text('childId, startDate, endDate and type are required'),
        findsOneWidget,
      );
    });

    testWidgets(
        'tapping a day that has a notice opens the notice details sheet',
        (tester) async {
      final now = DateTime.now();
      final dayStr = '${now.year}-${now.month.toString().padLeft(2, '0')}-15';
      final notice = {
        ..._notice,
        'startDate': dayStr,
        'endDate': dayStr,
      };
      final api = _defaultApi(notices: [notice]);

      await tester
          .pumpWidget(_wrap(const AttendanceCalendarScreen(), api: api));
      await tester.pumpAndSettle();

      // Tap day 15 in the grid
      await tester.tap(find.text('15').first);
      await tester.pumpAndSettle();

      expect(find.text('Absence Notice'), findsOneWidget);
      expect(find.text('Fever'), findsOneWidget);
      expect(find.text('Cancel Notice'), findsOneWidget);
    });

    testWidgets('cancelling a notice calls DELETE /guardian/absences/:id',
        (tester) async {
      final now = DateTime.now();
      final dayStr = '${now.year}-${now.month.toString().padLeft(2, '0')}-15';
      final notice = {
        ..._notice,
        'startDate': dayStr,
        'endDate': dayStr,
      };
      final api = _defaultApi(notices: [notice]);
      api.mockDelete('/guardian/absences/notice-1', {'ok': true});

      await tester
          .pumpWidget(_wrap(const AttendanceCalendarScreen(), api: api));
      await tester.pumpAndSettle();

      await tester.tap(find.text('15').first);
      await tester.pumpAndSettle();

      await tester.tap(find.text('Cancel Notice'));
      await tester.pumpAndSettle();

      final deleteCalls = api.calls.where((c) => c.method == 'DELETE').toList();
      expect(deleteCalls.length, 1);
      expect(deleteCalls.first.path, '/guardian/absences/notice-1');
    });

    testWidgets('successful cancellation shows "Notice cancelled" snackbar',
        (tester) async {
      final now = DateTime.now();
      final dayStr = '${now.year}-${now.month.toString().padLeft(2, '0')}-15';
      final notice = {
        ..._notice,
        'startDate': dayStr,
        'endDate': dayStr,
      };
      final api = _defaultApi(notices: [notice]);
      api.mockDelete('/guardian/absences/notice-1', {'ok': true});

      await tester
          .pumpWidget(_wrap(const AttendanceCalendarScreen(), api: api));
      await tester.pumpAndSettle();

      await tester.tap(find.text('15').first);
      await tester.pumpAndSettle();

      await tester.tap(find.text('Cancel Notice'));
      await tester.pumpAndSettle();

      expect(find.text('Notice cancelled'), findsOneWidget);
    });

    testWidgets('vacation notice shows beach_access icon in details',
        (tester) async {
      final now = DateTime.now();
      final dayStr = '${now.year}-${now.month.toString().padLeft(2, '0')}-20';
      final notice = {
        'id': 'notice-2',
        'childId': 'child-1',
        'type': 'vacation',
        'startDate': dayStr,
        'endDate': dayStr,
        'reason': null,
      };
      final api = _defaultApi(notices: [notice]);

      await tester
          .pumpWidget(_wrap(const AttendanceCalendarScreen(), api: api));
      await tester.pumpAndSettle();

      await tester.tap(find.text('20').first);
      await tester.pumpAndSettle();

      expect(find.text('Vacation Notice'), findsOneWidget);
      expect(find.byIcon(Icons.beach_access), findsOneWidget);
    });

    testWidgets('calendar reloads after successful notice submission',
        (tester) async {
      final api = _defaultApi();
      api.mockPost('/guardian/absences', {'notice': _notice}, status: 201);

      await tester
          .pumpWidget(_wrap(const AttendanceCalendarScreen(), api: api));
      await tester.pumpAndSettle();

      final getsBefore = api.calls.where((c) => c.method == 'GET').length;

      await tester.tap(find.text('Report Absence'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Submit Notice'));
      await tester.pumpAndSettle();

      final getsAfter = api.calls.where((c) => c.method == 'GET').length;
      // Should have made additional GET calls to reload data
      expect(getsAfter, greaterThan(getsBefore));
    });

    testWidgets('calendar reloads after successful notice cancellation',
        (tester) async {
      final now = DateTime.now();
      final dayStr = '${now.year}-${now.month.toString().padLeft(2, '0')}-15';
      final notice = {
        ..._notice,
        'startDate': dayStr,
        'endDate': dayStr,
      };
      final api = _defaultApi(notices: [notice]);
      api.mockDelete('/guardian/absences/notice-1', {'ok': true});

      await tester
          .pumpWidget(_wrap(const AttendanceCalendarScreen(), api: api));
      await tester.pumpAndSettle();

      final getsBefore = api.calls.where((c) => c.method == 'GET').length;

      await tester.tap(find.text('15').first);
      await tester.pumpAndSettle();
      await tester.tap(find.text('Cancel Notice'));
      await tester.pumpAndSettle();

      final getsAfter = api.calls.where((c) => c.method == 'GET').length;
      expect(getsAfter, greaterThan(getsBefore));
    });
  });
}
