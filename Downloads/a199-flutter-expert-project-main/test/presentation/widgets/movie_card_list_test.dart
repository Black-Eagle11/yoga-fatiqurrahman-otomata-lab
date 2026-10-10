import 'package:cached_network_image/cached_network_image.dart';
import 'package:ditonton/domain/entities/movie.dart';
import 'package:ditonton/presentation/widgets/movie_card_list.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

// Helper untuk membuat dummy Movie
Movie makeMovie({
  int id = 1,
  String? title = 'Spider-Man',
  String? overview = 'Overview',
  String? posterPath = '/path.jpg',
}) {
  return Movie(
    adult: false,
    backdropPath: 'backdropPath',
    genreIds: const [1, 2, 3],
    id: id,
    originalTitle: 'originalTitle',
    overview: overview,
    popularity: 1.0,
    posterPath: posterPath,
    releaseDate: 'releaseDate',
    title: title,
    video: false,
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
      navigatorObservers:
          observer != null ? <NavigatorObserver>[observer] : const <NavigatorObserver>[],
      routes: <String, WidgetBuilder>{
        '/': (_) => Scaffold(body: child),
        '/detail-movie': (context) {
          final arg = ModalRoute.of(context)!.settings.arguments;
          return Scaffold(body: Text('detail-$arg'));
        },
      },
      initialRoute: '/',
    );
  }

  group('MovieCard Widget Test', () {
    testWidgets('Menampilkan Title dan Overview dengan benar', (tester) async {
      final movie = makeMovie(title: 'Judul Film', overview: 'Deskripsi Singkat');

      await tester.pumpWidget(makeApp(MovieCard(movie)));

      expect(find.text('Judul Film'), findsOneWidget);
      expect(find.text('Deskripsi Singkat'), findsOneWidget);
    });

    testWidgets('Menampilkan fallback "-" jika title atau overview null', (tester) async {
      final movie = makeMovie(title: null, overview: null);

      await tester.pumpWidget(makeApp(MovieCard(movie)));

      // Title jadi '-' dan Overview jadi '-'
      expect(find.text('-'), findsNWidgets(2));
    });

    testWidgets('Navigasi ke halaman detail saat ditap', (tester) async {
      final observer = TestNavigatorObserver();
      final movie = makeMovie(id: 123);

      await tester.pumpWidget(makeApp(MovieCard(movie), observer: observer));
      await tester.pump(); // frame awal

      // bersihin push awal (route '/')
      observer.clear();

      final inkWellFinder = find.byType(InkWell);
      expect(inkWellFinder, findsOneWidget);

      await tester.tap(inkWellFinder);

      // proses tap + transisi navigasi (tanpa pumpAndSettle biar gak timeout gara-gara image)
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 800));

      // Verifikasi route dan arguments
      expect(observer.pushedRoutes.length, 1);
      expect(observer.pushedRoutes.first.settings.name, '/detail-movie');
      expect(observer.pushedRoutes.first.settings.arguments, 123);

      // Verifikasi halaman detail muncul
      expect(find.text('detail-123'), findsOneWidget);
    });

    testWidgets('Menampilkan Loading Indicator saat placeholder dipanggil', (tester) async {
      final movie = makeMovie();

      await tester.pumpWidget(makeApp(MovieCard(movie)));

      final imageFinder = find.byType(CachedNetworkImage);
      expect(imageFinder, findsOneWidget);

      final CachedNetworkImage imageWidget = tester.widget(imageFinder);

      // panggil builder placeholder secara manual -> nutup coverage bagian ini
      final Widget placeholder =
          imageWidget.placeholder!(tester.element(imageFinder), 'url');

      expect(placeholder, isA<Center>());
      final Center centerWidget = placeholder as Center;
      expect(centerWidget.child, isA<CircularProgressIndicator>());
    });

    testWidgets('Menampilkan Icon Error saat errorWidget dipanggil', (tester) async {
      final movie = makeMovie();

      await tester.pumpWidget(makeApp(MovieCard(movie)));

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
