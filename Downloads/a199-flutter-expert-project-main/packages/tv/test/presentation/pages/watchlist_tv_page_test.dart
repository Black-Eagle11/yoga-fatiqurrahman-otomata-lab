// test/presentation/pages/watchlist_tv_page_test.dart
import 'package:ditonton/common/state_enum.dart';
import 'package:ditonton/domain/entities/tv.dart';
import 'package:ditonton/presentation/pages/watchlist_tv_page.dart';
import 'package:ditonton/presentation/provider/watchlist_tv_notifier.dart';
import 'package:ditonton/presentation/widgets/tv_card_list.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mockito/annotations.dart';
import 'package:mockito/mockito.dart';
import 'package:provider/provider.dart';

import 'watchlist_tv_page_test.mocks.dart';

@GenerateMocks([WatchlistTvNotifier])
void main() {
  late MockWatchlistTvNotifier mockNotifier;

  // Aman: gak bergantung dummy_objects.dart
  const Tv tTv = Tv.watchlist(
    id: 1,
    name: 'Test TV',
    posterPath: 'posterPath',
    overview: 'overview',
  );

  setUpAll(() {
    WidgetController.hitTestWarningShouldBeFatal = false;
  });

  setUp(() {
    mockNotifier = MockWatchlistTvNotifier();

    when(mockNotifier.fetchWatchlistTv()).thenAnswer((_) async {});

    when(mockNotifier.watchlistState).thenReturn(RequestState.loading);
    when(mockNotifier.watchlistTvs).thenReturn(<Tv>[]);
    when(mockNotifier.message).thenReturn('');
  });

  Widget makeTestableWidget(Widget body) {
    return ChangeNotifierProvider<WatchlistTvNotifier>.value(
      value: mockNotifier,
      child: MaterialApp(home: body),
    );
  }

  Future<void> pumpInit(WidgetTester tester) async {
    // 1x buat ngejalanin postFrameCallback dari initState
    await tester.pump();
    // 1x lagi biar Consumer rebuild
    await tester.pump(const Duration(milliseconds: 50));
  }

  testWidgets('initState should call fetchWatchlistTv', (tester) async {
    when(mockNotifier.watchlistState).thenReturn(RequestState.loading);

    await tester.pumpWidget(makeTestableWidget(const WatchlistTvPage()));
    await pumpInit(tester);

    verify(mockNotifier.fetchWatchlistTv()).called(1);
  });

  testWidgets('when loading -> show CircularProgressIndicator', (tester) async {
    when(mockNotifier.watchlistState).thenReturn(RequestState.loading);

    await tester.pumpWidget(makeTestableWidget(const WatchlistTvPage()));
    await pumpInit(tester);

    expect(find.byType(CircularProgressIndicator), findsOneWidget);
  });

  testWidgets('when loaded -> show ListView and TvCard', (tester) async {
    when(mockNotifier.watchlistState).thenReturn(RequestState.loaded);
    when(mockNotifier.watchlistTvs).thenReturn(<Tv>[tTv]);

    await tester.pumpWidget(makeTestableWidget(const WatchlistTvPage()));
    await pumpInit(tester);

    expect(find.byType(ListView), findsOneWidget);
    expect(find.byType(TvCard), findsOneWidget);
  });

  testWidgets('when error -> show error message text with key', (tester) async {
    when(mockNotifier.watchlistState).thenReturn(RequestState.error);
    when(mockNotifier.message).thenReturn('Error message');

    await tester.pumpWidget(makeTestableWidget(const WatchlistTvPage()));
    await pumpInit(tester);

    expect(find.byKey(const Key('error_message')), findsOneWidget);
    expect(find.text('Error message'), findsOneWidget);
  });

  testWidgets('didPopNext should call fetchWatchlistTv again', (tester) async {
    when(mockNotifier.watchlistState).thenReturn(RequestState.loaded);
    when(mockNotifier.watchlistTvs).thenReturn(<Tv>[tTv]);

    await tester.pumpWidget(makeTestableWidget(const WatchlistTvPage()));
    await pumpInit(tester); // initState -> fetchWatchlistTv ke-1

    // PANGGIL MANUAL (tanpa RouteObserver + tanpa pumpAndSettle)
    final dynamic state = tester.state(find.byType(WatchlistTvPage));
    state.didPopNext();
    await tester.pump(); // proses panggilan fetch ke-2

    // total harus 2 (1 dari initState, 1 dari didPopNext)
    verify(mockNotifier.fetchWatchlistTv()).called(2);
  });
}
