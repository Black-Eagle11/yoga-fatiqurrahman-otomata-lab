import 'package:ditonton/common/state_enum.dart';
import 'package:ditonton/domain/entities/tv.dart';
import 'package:ditonton/presentation/pages/top_rated_tv_page.dart';
import 'package:ditonton/presentation/provider/top_rated_tv_notifier.dart';
import 'package:ditonton/presentation/widgets/tv_card_list.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mockito/annotations.dart';
import 'package:mockito/mockito.dart';
import 'package:provider/provider.dart';

import 'top_rated_tv_page_test.mocks.dart';

@GenerateMocks([TopRatedTvNotifier])
void main() {
  late MockTopRatedTvNotifier mockNotifier;

  setUp(() {
    mockNotifier = MockTopRatedTvNotifier();

    // dipanggil initState (postFrameCallback)
    when(mockNotifier.fetchTopRatedTv()).thenAnswer((_) async {});

    // default getter biar aman
    when(mockNotifier.state).thenReturn(RequestState.loading);
    when(mockNotifier.tvList).thenReturn(<Tv>[]);
    when(mockNotifier.message).thenReturn('');
  });

  Widget makeTestableWidget(Widget body) {
    return ChangeNotifierProvider<TopRatedTvNotifier>.value(
      value: mockNotifier,
      child: MaterialApp(home: body),
    );
  }

  Future<void> pumpInit(WidgetTester tester) async {
    await tester.pump(); // postFrameCallback jalan
    await tester.pump(const Duration(milliseconds: 50)); // Consumer rebuild
  }

  const tTv = Tv(
    backdropPath: 'backdropPath',
    firstAirDate: '2020-01-01',
    genreIds: <int>[1, 2, 3],
    id: 1,
    name: 'name',
    originCountry: <String>['US'],
    originalLanguage: 'en',
    originalName: 'originalName',
    overview: 'overview',
    popularity: 1.0,
    posterPath: '/posterPath',
    voteAverage: 1.0,
    voteCount: 1,
  );

  testWidgets('initState should call fetchTopRatedTv', (tester) async {
    when(mockNotifier.state).thenReturn(RequestState.loading);

    await tester.pumpWidget(makeTestableWidget(const TopRatedTvPage()));
    await pumpInit(tester);

    verify(mockNotifier.fetchTopRatedTv()).called(1);
  });

  testWidgets('when loading -> show CircularProgressIndicator', (tester) async {
    when(mockNotifier.state).thenReturn(RequestState.loading);

    await tester.pumpWidget(makeTestableWidget(const TopRatedTvPage()));
    await pumpInit(tester);

    expect(find.byType(CircularProgressIndicator), findsOneWidget);
  });

  testWidgets('when loaded -> show ListView and TvCard', (tester) async {
    when(mockNotifier.state).thenReturn(RequestState.loaded);
    when(mockNotifier.tvList).thenReturn(<Tv>[tTv]);

    await tester.pumpWidget(makeTestableWidget(const TopRatedTvPage()));
    await pumpInit(tester);

    expect(find.byType(ListView), findsOneWidget);
    expect(find.byType(TvCard), findsOneWidget);
  });

  testWidgets('when error -> show error message text with key', (tester) async {
    when(mockNotifier.state).thenReturn(RequestState.error);
    when(mockNotifier.message).thenReturn('Error message');

    await tester.pumpWidget(makeTestableWidget(const TopRatedTvPage()));
    await pumpInit(tester);

    expect(find.byKey(const Key('error_message')), findsOneWidget);
    expect(find.text('Error message'), findsOneWidget);
  });
}
