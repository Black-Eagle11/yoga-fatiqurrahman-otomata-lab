import 'dart:async';
import 'dart:io';
import 'dart:typed_data';

import 'package:ditonton/common/state_enum.dart';
import 'package:ditonton/domain/entities/genre.dart';
import 'package:ditonton/domain/entities/movie.dart';
import 'package:ditonton/domain/entities/movie_detail.dart';
import 'package:ditonton/presentation/pages/movie_detail_page.dart';
import 'package:ditonton/presentation/provider/movie_detail_notifier.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mockito/annotations.dart';
import 'package:mockito/mockito.dart';
import 'package:provider/provider.dart';

import '../../dummy_data/dummy_objects.dart';
import 'movie_detail_page_test.mocks.dart';

@GenerateMocks([MovieDetailNotifier])
void main() {
  late MockMovieDetailNotifier mockNotifier;

  setUpAll(() {
    // Biar CachedNetworkImage gak beneran network dan gak bikin test nyangkut.
    HttpOverrides.global = _TestHttpOverrides();
  });

  tearDownAll(() {
    HttpOverrides.global = null;
  });

  setUp(() {
    mockNotifier = MockMovieDetailNotifier();

    // initState (postFrameCallback)
    when(mockNotifier.fetchMovieDetail(any)).thenAnswer((_) async {});
    when(mockNotifier.loadWatchlistStatus(any)).thenAnswer((_) async {});

    // tombol watchlist
    when(mockNotifier.addWatchlist(any)).thenAnswer((_) async {});
    when(mockNotifier.removeFromWatchlist(any)).thenAnswer((_) async {});

    // default getter biar aman
    when(mockNotifier.movieState).thenReturn(RequestState.loading);
    when(mockNotifier.recommendationState).thenReturn(RequestState.empty);
    when(mockNotifier.movieRecommendations).thenReturn(<Movie>[]);
    when(mockNotifier.isAddedToWatchlist).thenReturn(false);
    when(mockNotifier.message).thenReturn('');
    when(mockNotifier.watchlistMessage).thenReturn('');

    when(mockNotifier.movie).thenReturn(testMovieDetail);
  });

  Widget makeTestableWidget(
    Widget body, {
    RouteFactory? onGenerateRoute,
  }) {
    return ChangeNotifierProvider<MovieDetailNotifier>.value(
      value: mockNotifier,
      child: MaterialApp(
        home: body,
        onGenerateRoute: onGenerateRoute,
      ),
    );
  }

  Future<void> pumpInit(WidgetTester tester) async {
    // 1x jalanin postFrameCallback
    await tester.pump();
    // 1x lagi biar Consumer rebuild
    await tester.pump(const Duration(milliseconds: 50));
  }

  group('MovieDetailPage - initState & states', () {
    testWidgets('initState should call fetchMovieDetail & loadWatchlistStatus',
        (tester) async {
      when(mockNotifier.movieState).thenReturn(RequestState.loading);

      await tester.pumpWidget(
        makeTestableWidget(const MovieDetailPage(id: 1)),
      );

      await tester.pump(); // trigger postFrameCallback

      verify(mockNotifier.fetchMovieDetail(1)).called(1);
      verify(mockNotifier.loadWatchlistStatus(1)).called(1);
    });

    testWidgets('loading -> show progress', (tester) async {
      when(mockNotifier.movieState).thenReturn(RequestState.loading);

      await tester.pumpWidget(
        makeTestableWidget(const MovieDetailPage(id: 1)),
      );
      await pumpInit(tester);

      expect(find.byType(CircularProgressIndicator), findsOneWidget);
    });

    testWidgets('loaded but movie == null -> show progress', (tester) async {
      when(mockNotifier.movieState).thenReturn(RequestState.loaded);
      when(mockNotifier.movie).thenReturn(null);

      await tester.pumpWidget(
        makeTestableWidget(const MovieDetailPage(id: 1)),
      );
      await pumpInit(tester);

      expect(find.byType(CircularProgressIndicator), findsOneWidget);
    });

    testWidgets('error with message -> show message', (tester) async {
      when(mockNotifier.movieState).thenReturn(RequestState.error);
      when(mockNotifier.message).thenReturn('Boom');

      await tester.pumpWidget(
        makeTestableWidget(const MovieDetailPage(id: 1)),
      );
      await pumpInit(tester);

      expect(find.text('Boom'), findsOneWidget);
    });

    testWidgets('error with empty message -> show "Error"', (tester) async {
      when(mockNotifier.movieState).thenReturn(RequestState.error);
      when(mockNotifier.message).thenReturn('');

      await tester.pumpWidget(
        makeTestableWidget(const MovieDetailPage(id: 1)),
      );
      await pumpInit(tester);

      expect(find.text('Error'), findsOneWidget);
    });

    testWidgets('loaded -> render DetailContent (Watchlist button exists)',
        (tester) async {
      when(mockNotifier.movieState).thenReturn(RequestState.loaded);
      when(mockNotifier.movie).thenReturn(testMovieDetail);
      when(mockNotifier.recommendationState).thenReturn(RequestState.empty);

      await tester.pumpWidget(
        makeTestableWidget(const MovieDetailPage(id: 1)),
      );
      await pumpInit(tester);

      expect(find.widgetWithText(FilledButton, 'Watchlist'), findsOneWidget);
    });
  });

  group('Watchlist button - icon & feedback', () {
    testWidgets('not added -> icon add', (tester) async {
      when(mockNotifier.movieState).thenReturn(RequestState.loaded);
      when(mockNotifier.movie).thenReturn(testMovieDetail);
      when(mockNotifier.isAddedToWatchlist).thenReturn(false);
      when(mockNotifier.recommendationState).thenReturn(RequestState.empty);

      await tester.pumpWidget(
        makeTestableWidget(const MovieDetailPage(id: 1)),
      );
      await pumpInit(tester);

      expect(find.byIcon(Icons.add), findsOneWidget);
    });

    testWidgets('added -> icon check', (tester) async {
      when(mockNotifier.movieState).thenReturn(RequestState.loaded);
      when(mockNotifier.movie).thenReturn(testMovieDetail);
      when(mockNotifier.isAddedToWatchlist).thenReturn(true);
      when(mockNotifier.recommendationState).thenReturn(RequestState.empty);

      await tester.pumpWidget(
        makeTestableWidget(const MovieDetailPage(id: 1)),
      );
      await pumpInit(tester);

      expect(find.byIcon(Icons.check), findsOneWidget);
    });

    testWidgets('tap add success -> SnackBar', (tester) async {
      when(mockNotifier.movieState).thenReturn(RequestState.loaded);
      when(mockNotifier.movie).thenReturn(testMovieDetail);
      when(mockNotifier.isAddedToWatchlist).thenReturn(false);
      when(mockNotifier.recommendationState).thenReturn(RequestState.empty);

      when(mockNotifier.watchlistMessage).thenReturn(
        MovieDetailNotifier.watchlistAddSuccessMessage,
      );

      await tester.pumpWidget(
        makeTestableWidget(const MovieDetailPage(id: 1)),
      );
      await pumpInit(tester);

      final btn = find.widgetWithText(FilledButton, 'Watchlist');
      await tester.tap(btn, warnIfMissed: false);
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 300));

      verify(mockNotifier.addWatchlist(testMovieDetail)).called(1);
      expect(find.byType(SnackBar), findsOneWidget);
      expect(
        find.text(MovieDetailNotifier.watchlistAddSuccessMessage),
        findsOneWidget,
      );
    });

    testWidgets('tap add failed -> AlertDialog', (tester) async {
      when(mockNotifier.movieState).thenReturn(RequestState.loaded);
      when(mockNotifier.movie).thenReturn(testMovieDetail);
      when(mockNotifier.isAddedToWatchlist).thenReturn(false);
      when(mockNotifier.recommendationState).thenReturn(RequestState.empty);

      when(mockNotifier.watchlistMessage).thenReturn('Failed');

      await tester.pumpWidget(
        makeTestableWidget(const MovieDetailPage(id: 1)),
      );
      await pumpInit(tester);

      final btn = find.widgetWithText(FilledButton, 'Watchlist');
      await tester.tap(btn, warnIfMissed: false);
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 300));
      await tester.pump(const Duration(milliseconds: 300));

      verify(mockNotifier.addWatchlist(testMovieDetail)).called(1);
      expect(find.byType(AlertDialog), findsOneWidget);
      expect(find.text('Failed'), findsOneWidget);
    });

    testWidgets('tap remove success -> SnackBar', (tester) async {
      when(mockNotifier.movieState).thenReturn(RequestState.loaded);
      when(mockNotifier.movie).thenReturn(testMovieDetail);
      when(mockNotifier.isAddedToWatchlist).thenReturn(true);
      when(mockNotifier.recommendationState).thenReturn(RequestState.empty);

      when(mockNotifier.watchlistMessage).thenReturn(
        MovieDetailNotifier.watchlistRemoveSuccessMessage,
      );

      await tester.pumpWidget(
        makeTestableWidget(const MovieDetailPage(id: 1)),
      );
      await pumpInit(tester);

      final btn = find.widgetWithText(FilledButton, 'Watchlist');
      await tester.tap(btn, warnIfMissed: false);
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 300));

      verify(mockNotifier.removeFromWatchlist(testMovieDetail)).called(1);
      expect(find.byType(SnackBar), findsOneWidget);
      expect(
        find.text(MovieDetailNotifier.watchlistRemoveSuccessMessage),
        findsOneWidget,
      );
    });

    testWidgets('tap remove failed -> AlertDialog', (tester) async {
      when(mockNotifier.movieState).thenReturn(RequestState.loaded);
      when(mockNotifier.movie).thenReturn(testMovieDetail);
      when(mockNotifier.isAddedToWatchlist).thenReturn(true);
      when(mockNotifier.recommendationState).thenReturn(RequestState.empty);

      when(mockNotifier.watchlistMessage).thenReturn('Remove Failed');

      await tester.pumpWidget(
        makeTestableWidget(const MovieDetailPage(id: 1)),
      );
      await pumpInit(tester);

      final btn = find.widgetWithText(FilledButton, 'Watchlist');
      await tester.tap(btn, warnIfMissed: false);
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 300));
      await tester.pump(const Duration(milliseconds: 300));

      verify(mockNotifier.removeFromWatchlist(testMovieDetail)).called(1);
      expect(find.byType(AlertDialog), findsOneWidget);
      expect(find.text('Remove Failed'), findsOneWidget);
    });

    testWidgets('mounted check: unmount before await done -> return early',
        (tester) async {
      when(mockNotifier.movieState).thenReturn(RequestState.loaded);
      when(mockNotifier.movie).thenReturn(testMovieDetail);
      when(mockNotifier.isAddedToWatchlist).thenReturn(false);
      when(mockNotifier.recommendationState).thenReturn(RequestState.empty);

      final completer = Completer<void>();
      when(mockNotifier.addWatchlist(any)).thenAnswer((_) => completer.future);

      await tester.pumpWidget(
        makeTestableWidget(const MovieDetailPage(id: 1)),
      );
      await pumpInit(tester);

      final btn = find.widgetWithText(FilledButton, 'Watchlist');
      await tester.tap(btn, warnIfMissed: false);
      await tester.pump(); // masuk async onPressed

      // unmount sebelum future selesai
      await tester.pumpWidget(const MaterialApp(home: SizedBox.shrink()));
      completer.complete();
      await tester.pump();

      // kalau mounted check kepake -> gak crash
      expect(true, isTrue);
    });
  });

  group('Recommendations states', () {
    testWidgets('loading -> show progress', (tester) async {
      when(mockNotifier.movieState).thenReturn(RequestState.loaded);
      when(mockNotifier.movie).thenReturn(testMovieDetail);

      when(mockNotifier.recommendationState).thenReturn(RequestState.loading);
      when(mockNotifier.movieRecommendations).thenReturn(<Movie>[]);

      await tester.pumpWidget(
        makeTestableWidget(const MovieDetailPage(id: 1)),
      );
      await pumpInit(tester);

      // JANGAN findsOneWidget, karena placeholder CachedNetworkImage bisa bikin 2 progress
      expect(find.byType(CircularProgressIndicator), findsWidgets);
    });

    testWidgets('error with empty message -> show default', (tester) async {
      when(mockNotifier.movieState).thenReturn(RequestState.loaded);
      when(mockNotifier.movie).thenReturn(testMovieDetail);

      when(mockNotifier.recommendationState).thenReturn(RequestState.error);
      when(mockNotifier.message).thenReturn('');
      when(mockNotifier.movieRecommendations).thenReturn(<Movie>[]);

      await tester.pumpWidget(
        makeTestableWidget(const MovieDetailPage(id: 1)),
      );
      await pumpInit(tester);

      expect(find.text('Failed to load recommendations'), findsOneWidget);
    });

    testWidgets('error with message -> show message', (tester) async {
      when(mockNotifier.movieState).thenReturn(RequestState.loaded);
      when(mockNotifier.movie).thenReturn(testMovieDetail);

      when(mockNotifier.recommendationState).thenReturn(RequestState.error);
      when(mockNotifier.message).thenReturn('Rec error');
      when(mockNotifier.movieRecommendations).thenReturn(<Movie>[]);

      await tester.pumpWidget(
        makeTestableWidget(const MovieDetailPage(id: 1)),
      );
      await pumpInit(tester);

      expect(find.text('Rec error'), findsOneWidget);
    });

    testWidgets('loaded -> show ListView and tap navigates', (tester) async {
      await tester.binding.setSurfaceSize(const Size(1200, 2000));
      addTearDown(() => tester.binding.setSurfaceSize(null));

      const recMovie = Movie(
        adult: false,
        backdropPath: 'backdrop',
        genreIds: <int>[1],
        id: 557,
        originalTitle: 'Spider-Man',
        overview: 'overview',
        popularity: 1,
        posterPath: '/path.jpg',
        releaseDate: '2002-05-01',
        title: 'Spider-Man',
        video: false,
        voteAverage: 7.2,
        voteCount: 1,
      );

      when(mockNotifier.movieState).thenReturn(RequestState.loaded);
      when(mockNotifier.movie).thenReturn(testMovieDetail);
      when(mockNotifier.recommendationState).thenReturn(RequestState.loaded);
      when(mockNotifier.movieRecommendations).thenReturn(<Movie>[recMovie]);

      await tester.pumpWidget(
        makeTestableWidget(
          const MovieDetailPage(id: 1),
          onGenerateRoute: (settings) {
            if (settings.name == MovieDetailPage.ROUTE_NAME) {
              return MaterialPageRoute(
                builder: (_) => Scaffold(
                  body: Text('replaced ${settings.arguments}'),
                ),
                settings: settings,
              );
            }
            return null;
          },
        ),
      );
      await pumpInit(tester);

      // Ambil ListView recommendations (biasanya horizontal)
      final recList = find.byWidgetPredicate(
        (w) => w is ListView && w.scrollDirection == Axis.horizontal,
      );

      expect(recList, findsOneWidget);

      final recInk = find.descendant(
        of: recList,
        matching: find.byType(InkWell),
      ).first;

      final pageScrollable = find.descendant(
        of: find.byType(MovieDetailPage),
        matching: find.byType(Scrollable),
      ).first;

      await tester.drag(pageScrollable, const Offset(0, -800));
      await tester.pump(const Duration(milliseconds: 400));

      await tester.ensureVisible(recInk);
      await tester.pump(const Duration(milliseconds: 100));

      await tester.tap(recInk, warnIfMissed: false);
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 400));

      expect(find.text('replaced 557'), findsOneWidget);
    });

    testWidgets('empty state -> no ListView', (tester) async {
      when(mockNotifier.movieState).thenReturn(RequestState.loaded);
      when(mockNotifier.movie).thenReturn(testMovieDetail);

      when(mockNotifier.recommendationState).thenReturn(RequestState.empty);
      when(mockNotifier.movieRecommendations).thenReturn(<Movie>[]);

      await tester.pumpWidget(
        makeTestableWidget(const MovieDetailPage(id: 1)),
      );
      await pumpInit(tester);

      expect(find.byType(ListView), findsNothing);
    });
  });

  group('Genres & duration formatting', () {
    testWidgets('genres empty & runtime < 60 -> "45m"', (tester) async {
      const movie = MovieDetail(
        adult: false,
        backdropPath: 'backdrop',
        genres: <Genre>[],
        id: 1,
        originalTitle: 'ori',
        overview: 'ov',
        posterPath: '/path.jpg',
        releaseDate: '2020-01-01',
        runtime: 45,
        title: 'Title',
        voteAverage: 8.0,
        voteCount: 10,
      );

      when(mockNotifier.recommendationState).thenReturn(RequestState.empty);

      await tester.pumpWidget(
        ChangeNotifierProvider<MovieDetailNotifier>.value(
          value: mockNotifier,
          child: const MaterialApp(
            home: Scaffold(
              body: DetailContent(
                movie: movie,
                recommendations: <Movie>[],
                isAddedWatchlist: false,
              ),
            ),
          ),
        ),
      );
      await tester.pump();

      expect(find.text('45m'), findsOneWidget);
    });

    testWidgets('genres join & runtime >= 60 -> "2h 5m" and genres',
        (tester) async {
      const movie = MovieDetail(
        adult: false,
        backdropPath: 'backdrop',
        genres: <Genre>[
          Genre(id: 1, name: 'Action'),
          Genre(id: 2, name: 'Comedy'),
        ],
        id: 1,
        originalTitle: 'ori',
        overview: 'ov',
        posterPath: '/path.jpg',
        releaseDate: '2020-01-01',
        runtime: 125,
        title: 'Title',
        voteAverage: 8.0,
        voteCount: 10,
      );

      when(mockNotifier.recommendationState).thenReturn(RequestState.empty);

      await tester.pumpWidget(
        ChangeNotifierProvider<MovieDetailNotifier>.value(
          value: mockNotifier,
          child: const MaterialApp(
            home: Scaffold(
              body: DetailContent(
                movie: movie,
                recommendations: <Movie>[],
                isAddedWatchlist: false,
              ),
            ),
          ),
        ),
      );
      await tester.pump();

      expect(find.text('2h 5m'), findsOneWidget);
      expect(find.text('Action, Comedy'), findsOneWidget);
    });
  });

  group('Back button pop', () {
    testWidgets('tap back button should pop route', (tester) async {
      await tester.binding.setSurfaceSize(const Size(1200, 2000));
      addTearDown(() => tester.binding.setSurfaceSize(null));

      when(mockNotifier.movieState).thenReturn(RequestState.loaded);
      when(mockNotifier.movie).thenReturn(testMovieDetail);
      when(mockNotifier.recommendationState).thenReturn(RequestState.empty);

      await tester.pumpWidget(
        MaterialApp(
          home: Builder(
            builder: (context) => Scaffold(
              body: Center(
                child: ElevatedButton(
                  onPressed: () {
                    Navigator.push(
                      context,
                      MaterialPageRoute(
                        builder: (_) => ChangeNotifierProvider<
                            MovieDetailNotifier>.value(
                          value: mockNotifier,
                          child: const MovieDetailPage(id: 1),
                        ),
                      ),
                    );
                  },
                  child: const Text('open'),
                ),
              ),
            ),
          ),
        ),
      );

      await tester.tap(find.text('open'));
      await tester.pump(); // mulai push anim
      await tester.pump(const Duration(milliseconds: 400));
      await tester.pump(); // postFrameCallback page

      expect(find.byType(MovieDetailPage), findsOneWidget);

      await tester.tap(find.byIcon(Icons.arrow_back), warnIfMissed: false);
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 400));

      expect(find.text('open'), findsOneWidget);
    });
  });
}

class _TestHttpOverrides extends HttpOverrides {
  @override
  HttpClient createHttpClient(SecurityContext? context) => _TestHttpClient();
}

class _TestHttpClient extends Fake implements HttpClient {
  @override
  Future<HttpClientRequest> getUrl(Uri url) async => _TestHttpClientRequest();

  @override
  Future<HttpClientRequest> openUrl(String method, Uri url) async =>
      _TestHttpClientRequest();
}

class _TestHttpClientRequest extends Fake implements HttpClientRequest {
  @override
  Future<HttpClientResponse> close() async => _TestHttpClientResponse();
}

class _TestHttpClientResponse extends Fake implements HttpClientResponse {
  @override
  int get statusCode => HttpStatus.ok;

  @override
  int get contentLength => _transparentImage.length;

  @override
  StreamSubscription<List<int>> listen(
    void Function(List<int>)? onData, {
    Function? onError,
    void Function()? onDone,
    bool? cancelOnError,
  }) {
    final stream = Stream<List<int>>.fromIterable(<List<int>>[_transparentImage]);
    return stream.listen(
      onData,
      onError: onError,
      onDone: onDone,
      cancelOnError: cancelOnError,
    );
  }
}

final Uint8List _transparentImage = Uint8List.fromList(_kTransparentImage);

const List<int> _kTransparentImage = <int>[
  0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A,
  0x00, 0x00, 0x00, 0x0D, 0x49, 0x48, 0x44, 0x52,
  0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
  0x08, 0x06, 0x00, 0x00, 0x00, 0x1F, 0x15, 0xC4,
  0x89, 0x00, 0x00, 0x00, 0x0A, 0x49, 0x44, 0x41,
  0x54, 0x78, 0x9C, 0x63, 0x00, 0x01, 0x00, 0x00,
  0x05, 0x00, 0x01, 0x0D, 0x0A, 0x2D, 0xB4, 0x00,
  0x00, 0x00, 0x00, 0x49, 0x45, 0x4E, 0x44, 0xAE,
  0x42, 0x60, 0x82,
];
