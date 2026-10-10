import 'package:ditonton/common/state_enum.dart';
import 'package:ditonton/domain/entities/movie.dart';
import 'package:ditonton/presentation/pages/top_rated_movies_page.dart';
import 'package:ditonton/presentation/provider/top_rated_movies_notifier.dart';
import 'package:ditonton/presentation/widgets/movie_card_list.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mockito/annotations.dart';
import 'package:mockito/mockito.dart';
import 'package:provider/provider.dart';

import 'top_rated_movies_page_test.mocks.dart';

@GenerateMocks([TopRatedMoviesNotifier])
void main() {
  late MockTopRatedMoviesNotifier mockNotifier;

  setUp(() {
    mockNotifier = MockTopRatedMoviesNotifier();

    // dipanggil initState (postFrameCallback)
    when(mockNotifier.fetchTopRatedMovies()).thenAnswer((_) async {});

    // default getter biar aman kalau ada akses tak terduga
    when(mockNotifier.state).thenReturn(RequestState.loading);
    when(mockNotifier.movies).thenReturn(<Movie>[]);
    when(mockNotifier.message).thenReturn('');
  });

  Widget makeTestableWidget(Widget body) {
    return ChangeNotifierProvider<TopRatedMoviesNotifier>.value(
      value: mockNotifier,
      child: MaterialApp(
        home: body,
      ),
    );
  }

  Future<void> pumpInit(WidgetTester tester) async {
    // 1x supaya postFrameCallback jalan
    await tester.pump();
    // 1x supaya Consumer rebuild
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

  testWidgets('initState should call fetchTopRatedMovies', (tester) async {
    when(mockNotifier.state).thenReturn(RequestState.loading);

    await tester.pumpWidget(makeTestableWidget(const TopRatedMoviesPage()));
    await pumpInit(tester);

    verify(mockNotifier.fetchTopRatedMovies()).called(1);
  });

  testWidgets('when loading -> show CircularProgressIndicator', (tester) async {
    when(mockNotifier.state).thenReturn(RequestState.loading);

    await tester.pumpWidget(makeTestableWidget(const TopRatedMoviesPage()));
    await pumpInit(tester);

    expect(find.byType(CircularProgressIndicator), findsOneWidget);
  });

  testWidgets('when loaded -> show ListView and MovieCard', (tester) async {
    when(mockNotifier.state).thenReturn(RequestState.loaded);
    when(mockNotifier.movies).thenReturn(<Movie>[tMovie]);

    await tester.pumpWidget(makeTestableWidget(const TopRatedMoviesPage()));
    await pumpInit(tester);

    expect(find.byType(ListView), findsOneWidget);
    expect(find.byType(MovieCard), findsOneWidget);
  });

  testWidgets('when error -> show error message text with key', (tester) async {
    when(mockNotifier.state).thenReturn(RequestState.error);
    when(mockNotifier.message).thenReturn('Error message');

    await tester.pumpWidget(makeTestableWidget(const TopRatedMoviesPage()));
    await pumpInit(tester);

    expect(find.byKey(const Key('error_message')), findsOneWidget);
    expect(find.text('Error message'), findsOneWidget);
  });
}
