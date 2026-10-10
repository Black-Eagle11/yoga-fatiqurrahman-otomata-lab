import 'package:ditonton/common/state_enum.dart';
import 'package:ditonton/domain/entities/movie.dart';
import 'package:ditonton/presentation/pages/popular_movies_page.dart';
import 'package:ditonton/presentation/provider/popular_movies_notifier.dart';
import 'package:ditonton/presentation/widgets/movie_card_list.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mockito/annotations.dart';
import 'package:mockito/mockito.dart';
import 'package:provider/provider.dart';

import 'popular_movies_page_test.mocks.dart';

@GenerateMocks([PopularMoviesNotifier])
void main() {
  late MockPopularMoviesNotifier mockNotifier;

  setUp(() {
    mockNotifier = MockPopularMoviesNotifier();

    // initState -> postFrameCallback
    when(mockNotifier.fetchPopularMovies()).thenAnswer((_) async {});

    // default getter biar aman
    when(mockNotifier.state).thenReturn(RequestState.loading);
    when(mockNotifier.movies).thenReturn(<Movie>[]);
    when(mockNotifier.message).thenReturn('');
  });

  Widget makeTestableWidget(Widget body) {
    return ChangeNotifierProvider<PopularMoviesNotifier>.value(
      value: mockNotifier,
      child: MaterialApp(
        home: body,
      ),
    );
  }

  Future<void> pumpInit(WidgetTester tester) async {
    // 1x biar postFrameCallback jalan
    await tester.pump();
    // 1x biar Consumer rebuild
    await tester.pump(const Duration(milliseconds: 50));
  }

  const tMovie = Movie(
    adult: false,
    backdropPath: 'backdropPath',
    genreIds: <int>[1, 2, 3],
    id: 1,
    originalTitle: 'originalTitle',
    overview: 'overview',
    popularity: 1,
    posterPath: 'posterPath',
    releaseDate: 'releaseDate',
    title: 'title',
    video: false,
    voteAverage: 1,
    voteCount: 1,
  );

  testWidgets('initState should call fetchPopularMovies', (tester) async {
    when(mockNotifier.state).thenReturn(RequestState.loading);

    await tester.pumpWidget(
      makeTestableWidget(const PopularMoviesPage()),
    );
    await pumpInit(tester);

    verify(mockNotifier.fetchPopularMovies()).called(1);
  });

  testWidgets('when loading -> show CircularProgressIndicator', (tester) async {
    when(mockNotifier.state).thenReturn(RequestState.loading);

    await tester.pumpWidget(
      makeTestableWidget(const PopularMoviesPage()),
    );
    await pumpInit(tester);

    expect(find.byType(CircularProgressIndicator), findsOneWidget);
  });

  testWidgets('when loaded -> show ListView and MovieCard', (tester) async {
    when(mockNotifier.state).thenReturn(RequestState.loaded);
    when(mockNotifier.movies).thenReturn(<Movie>[tMovie]);

    await tester.pumpWidget(
      makeTestableWidget(const PopularMoviesPage()),
    );
    await pumpInit(tester);

    expect(find.byType(ListView), findsOneWidget);
    expect(find.byType(MovieCard), findsOneWidget);
  });

  testWidgets('when error -> show error message text with key', (tester) async {
    when(mockNotifier.state).thenReturn(RequestState.error);
    when(mockNotifier.message).thenReturn('Something went wrong');

    await tester.pumpWidget(
      makeTestableWidget(const PopularMoviesPage()),
    );
    await pumpInit(tester);

    expect(find.byKey(const Key('error_message')), findsOneWidget);
    expect(find.text('Something went wrong'), findsOneWidget);
  });
}
