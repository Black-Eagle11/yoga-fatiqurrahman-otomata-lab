import 'package:ditonton/common/state_enum.dart';
import 'package:ditonton/domain/entities/movie.dart';
import 'package:ditonton/presentation/pages/search_page.dart';
import 'package:ditonton/presentation/provider/movie_search_notifier.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mockito/annotations.dart';
import 'package:mockito/mockito.dart';
import 'package:provider/provider.dart';

import 'search_page_test.mocks.dart';

@GenerateMocks([MovieSearchNotifier])
void main() {
  late MockMovieSearchNotifier mockNotifier;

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
    return ChangeNotifierProvider<MovieSearchNotifier>.value(
      value: mockNotifier,
      child: const MaterialApp(
        home: SearchPage(), // <-- ini yang nge-cover constructor const-nya
      ),
    );
  }

  setUp(() {
    mockNotifier = MockMovieSearchNotifier();

    when(mockNotifier.state).thenReturn(RequestState.empty);
    when(mockNotifier.searchResult).thenReturn(<Movie>[]);
    when(mockNotifier.fetchMovieSearch(any)).thenAnswer((_) async {});
  });

  testWidgets('constructor const SearchPage ter-cover + tampil AppBar dan label',
      (tester) async {
    await tester.pumpWidget(makeTestableWidget());

    expect(find.text('Search'), findsOneWidget);
    expect(find.text('Search Result'), findsOneWidget);
    expect(find.byType(TextField), findsOneWidget);
  });

  testWidgets('submit query memanggil fetchMovieSearch', (tester) async {
    await tester.pumpWidget(makeTestableWidget());

    await tester.enterText(find.byType(TextField), 'spiderman');
    await tester.testTextInput.receiveAction(TextInputAction.search);
    await tester.pump();

    verify(mockNotifier.fetchMovieSearch('spiderman')).called(1);
  });

  testWidgets('loading -> tampil CircularProgressIndicator', (tester) async {
    when(mockNotifier.state).thenReturn(RequestState.loading);

    await tester.pumpWidget(makeTestableWidget());
    await tester.pump();

    expect(find.byType(CircularProgressIndicator), findsOneWidget);
  });

  testWidgets('loaded -> tampil ListView + MovieCard (cek title biar stabil)',
      (tester) async {
    when(mockNotifier.state).thenReturn(RequestState.loaded);
    when(mockNotifier.searchResult).thenReturn(<Movie>[
      makeMovie(id: 1, title: 'Movie 1'),
      makeMovie(id: 2, title: 'Movie 2'),
    ]);

    await tester.pumpWidget(makeTestableWidget());
    await tester.pump();

    expect(find.byType(ListView), findsOneWidget);
    expect(find.text('Movie 1'), findsOneWidget);
    expect(find.text('Movie 2'), findsOneWidget);
  });

  testWidgets('idle/error -> SizedBox.shrink', (tester) async {
    when(mockNotifier.state).thenReturn(RequestState.error);

    await tester.pumpWidget(makeTestableWidget());
    await tester.pump();

    expect(find.byType(SizedBox), findsWidgets);
  });
}
