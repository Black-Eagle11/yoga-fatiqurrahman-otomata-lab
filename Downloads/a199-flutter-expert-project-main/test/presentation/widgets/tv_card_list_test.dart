// test/presentation/widgets/tv_card_list_test.dart
import 'package:cached_network_image/cached_network_image.dart';
import 'package:ditonton/domain/entities/tv.dart';
import 'package:ditonton/presentation/widgets/tv_card_list.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

// Helper untuk membuat dummy Tv
Tv makeTv({
  int id = 1,
  String? name = 'Spider-Man TV',
  String? overview = 'Overview',
  String? posterPath = '/path.jpg',
}) {
  return Tv(
    backdropPath: 'backdropPath',
    firstAirDate: '2020-05-05',
    genreIds: const <int>[1, 2, 3],
    id: id,
    name: name,
    originCountry: const <String>['US'],
    originalLanguage: 'en',
    originalName: 'originalName',
    overview: overview,
    popularity: 1.0,
    posterPath: posterPath,
    voteAverage: 1.0,
    voteCount: 1,
  );
}

// Mock NavigatorObserver untuk cek navigasi
class TestNavigatorObserver extends NavigatorObserver {
  final List<Route<dynamic>> pushedRoutes = <Route<dynamic>>[];

  @override
  void didPush(Route<dynamic> route, Route<dynamic>? previousRoute) {
    pushedRoutes.add(route);
    super.didPush(route, previousRoute);
  }

  void clear() => pushedRoutes.clear();
}

void main() {
  // Setup dasar untuk Material App
  Widget makeApp(Widget child, {NavigatorObserver? observer}) {
    return MaterialApp(
      navigatorObservers: observer != null
          ? <NavigatorObserver>[observer]
          : const <NavigatorObserver>[],
      routes: <String, WidgetBuilder>{
        '/': (_) => Scaffold(body: child),
        '/detail-tv': (context) {
          final arg = ModalRoute.of(context)!.settings.arguments;
          return Scaffold(body: Text('detail-tv-$arg'));
        },
      },
      initialRoute: '/',
    );
  }

  group('TvCard Widget Test', () {
    testWidgets('Menampilkan name dan overview dengan benar', (tester) async {
      final tv = makeTv(name: 'Judul TV', overview: 'Deskripsi Singkat');

      await tester.pumpWidget(makeApp(TvCard(tv)));

      expect(find.text('Judul TV'), findsOneWidget);
      expect(find.text('Deskripsi Singkat'), findsOneWidget);
    });

    testWidgets('Menampilkan fallback "-" jika name atau overview null',
        (tester) async {
      final tv = makeTv(name: null, overview: null);

      await tester.pumpWidget(makeApp(TvCard(tv)));

      // name -> '-' dan overview -> '-'
      expect(find.text('-'), findsNWidgets(2));
    });

    testWidgets('Navigasi ke halaman detail saat ditap', (tester) async {
      final observer = TestNavigatorObserver();
      final tv = makeTv(id: 123);

      await tester.pumpWidget(makeApp(TvCard(tv), observer: observer));
      await tester.pump(); // frame awal

      // bersihin push awal (route '/')
      observer.clear();

      final inkWellFinder = find.byType(InkWell);
      expect(inkWellFinder, findsOneWidget);

      await tester.tap(inkWellFinder);

      // proses tap + transisi navigasi (tanpa pumpAndSettle biar aman)
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 800));

      // Verifikasi route dan arguments
      expect(observer.pushedRoutes.length, 1);
      expect(observer.pushedRoutes.first.settings.name, '/detail-tv');
      expect(observer.pushedRoutes.first.settings.arguments, 123);

      // Verifikasi halaman detail muncul
      expect(find.text('detail-tv-123'), findsOneWidget);
    });

    testWidgets('Menampilkan Loading Indicator saat placeholder dipanggil',
        (tester) async {
      final tv = makeTv();

      await tester.pumpWidget(makeApp(TvCard(tv)));

      final imageFinder = find.byType(CachedNetworkImage);
      expect(imageFinder, findsOneWidget);

      final CachedNetworkImage imageWidget = tester.widget(imageFinder);

      // panggil builder placeholder secara manual
      final Widget placeholder =
          imageWidget.placeholder!(tester.element(imageFinder), 'url');

      expect(placeholder, isA<Center>());
      final Center centerWidget = placeholder as Center;
      expect(centerWidget.child, isA<CircularProgressIndicator>());
    });

    testWidgets('Menampilkan Icon Error saat errorWidget dipanggil',
        (tester) async {
      final tv = makeTv();

      await tester.pumpWidget(makeApp(TvCard(tv)));

      final imageFinder = find.byType(CachedNetworkImage);
      expect(imageFinder, findsOneWidget);

      final CachedNetworkImage imageWidget = tester.widget(imageFinder);

      // panggil builder errorWidget secara manual
      final Widget errorWidget =
          imageWidget.errorWidget!(tester.element(imageFinder), 'url', Object());

      expect(errorWidget, isA<Icon>());
      final Icon iconWidget = errorWidget as Icon;
      expect(iconWidget.icon, Icons.error);
    });
  });
}
