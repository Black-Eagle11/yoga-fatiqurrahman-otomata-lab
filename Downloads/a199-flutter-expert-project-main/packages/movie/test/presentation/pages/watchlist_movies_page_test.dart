import 'package:ditonton/common/state_enum.dart';
import 'package:ditonton/common/utils.dart'; // routeObserver
import 'package:ditonton/domain/entities/movie.dart';
import 'package:ditonton/presentation/pages/watchlist_movies_page.dart';
import 'package:ditonton/presentation/provider/watchlist_movie_notifier.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mockito/annotations.dart';
import 'package:mockito/mockito.dart';
import 'package:provider/provider.dart';

import 'watchlist_movies_page_test.mocks.dart';

@GenerateMocks([WatchlistMovieNotifier])
void main() {
  late MockWatchlistMovieNotifier mockNotifier;

  Movie makeMovie({int id = 1, String title = 'Movie 1'}) => Movie(
        adult: false,
        backdropPath: '/backdrop.jpg',
        genreIds: const [1],
        id: id,
        originalTitle: title,
        overview: 'overview',
        popularity: 1.0,
        posterPath: '/poster.jpg',
        releaseDate: '2020-01-01',
        title: title,
        video: false,
        voteAverage: 8.0,
        voteCount: 10,
      );

  Widget makeTestableWidget() {
    return ChangeNotifierProvider<WatchlistMovieNotifier>.value(
      value: mockNotifier,
      child: MaterialApp(
        navigatorObservers: [routeObserver], // penting: supaya subscribe() kepanggil
        home: const WatchlistMoviesPage(),
      ),
    );
  }

  setUp(() {
    mockNotifier = MockWatchlistMovieNotifier();

    when(mockNotifier.watchlistState).thenReturn(RequestState.empty);
    when(mockNotifier.watchlistMovies).thenReturn(<Movie>[]);
    when(mockNotifier.message).thenReturn('');
    when(mockNotifier.fetchWatchlistMovies()).thenAnswer((_) async {});
  });

  testWidgets('initState memanggil fetchWatchlistMovies (post frame)', (tester) async {
    await tester.pumpWidget(makeTestableWidget());
    await tester.pump(); // jalanin postFrameCallback
    verify(mockNotifier.fetchWatchlistMovies()).called(1);
  });

  testWidgets('loading state tampil CircularProgressIndicator', (tester) async {
    when(mockNotifier.watchlistState).thenReturn(RequestState.loading);

    await tester.pumpWidget(makeTestableWidget());
    await tester.pump();

    expect(find.byType(CircularProgressIndicator), findsOneWidget);
  });

  testWidgets('loaded state tampil ListView + MovieCard', (tester) async {
    when(mockNotifier.watchlistState).thenReturn(RequestState.loaded);
    when(mockNotifier.watchlistMovies).thenReturn(<Movie>[
      makeMovie(id: 1, title: 'Movie 1'),
      makeMovie(id: 2, title: 'Movie 2'),
    ]);

    await tester.pumpWidget(makeTestableWidget());
    await tester.pump();

    expect(find.byType(ListView), findsOneWidget);
    expect(find.text('Movie 1'), findsOneWidget);
    expect(find.text('Movie 2'), findsOneWidget);
  });

  testWidgets('error state tampil error_message + message', (tester) async {
    when(mockNotifier.watchlistState).thenReturn(RequestState.error);
    when(mockNotifier.message).thenReturn('Something went wrong');

    await tester.pumpWidget(makeTestableWidget());
    await tester.pump();

    expect(find.byKey(const Key('error_message')), findsOneWidget);
    expect(find.text('Something went wrong'), findsOneWidget);
  });

  testWidgets('didPopNext memanggil fetchWatchlistMovies lagi saat balik ke page', (tester) async {
    await tester.pumpWidget(makeTestableWidget());

    // initState postFrame (call pertama)
    await tester.pump();
    verify(mockNotifier.fetchWatchlistMovies()).called(1);

    // reset biar fokus didPopNext
    clearInteractions(mockNotifier);

    // panggil didPopNext langsung
    final state = tester.state(find.byType(WatchlistMoviesPage));
    (state as dynamic).didPopNext();

    await tester.pump();
    verify(mockNotifier.fetchWatchlistMovies()).called(1);
  });
}
