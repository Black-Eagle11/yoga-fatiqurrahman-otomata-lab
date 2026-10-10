// test/presentation/provider/top_rated_tv_notifier_test.dart
import 'package:dartz/dartz.dart';
import 'package:ditonton/common/failure.dart';
import 'package:ditonton/common/state_enum.dart';
import 'package:ditonton/domain/entities/tv.dart';
import 'package:ditonton/domain/usecases/get_top_rated_tv.dart';
import 'package:ditonton/presentation/provider/top_rated_tv_notifier.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mockito/annotations.dart';
import 'package:mockito/mockito.dart';

import 'top_rated_tv_notifier_test.mocks.dart';

@GenerateMocks([GetTopRatedTv])
void main() {
  late MockGetTopRatedTv mockGetTopRatedTv;
  late TopRatedTvNotifier notifier;
  late int listenerCallCount;

  setUp(() {
    listenerCallCount = 0;
    mockGetTopRatedTv = MockGetTopRatedTv();
    notifier = TopRatedTvNotifier(getTopRatedTv: mockGetTopRatedTv)
      ..addListener(() {
        listenerCallCount += 1;
      });
  });

  const tTv = Tv(
    backdropPath: '/backdrop.jpg',
    firstAirDate: '2020-05-05',
    genreIds: <int>[1, 2],
    id: 1,
    name: 'Title',
    originCountry: <String>['US'],
    originalLanguage: 'en',
    originalName: 'Original Title',
    overview: 'Overview',
    popularity: 1.0,
    posterPath: '/poster.jpg',
    voteAverage: 8.0,
    voteCount: 10,
  );

  const tTvList = <Tv>[tTv];

  test('initial state should be empty', () {
    expect(notifier.state, RequestState.empty);
    expect(notifier.tvList, <Tv>[]);
    expect(notifier.message, '');
    expect(listenerCallCount, 0);
  });

  test('should change state to loading when usecase is called', () async {
    // arrange
    when(mockGetTopRatedTv.execute()).thenAnswer(
      (_) async => const Right<Failure, List<Tv>>(tTvList),
    );

    // act
    notifier.fetchTopRatedTv();

    // assert
    expect(notifier.state, RequestState.loading);
    expect(listenerCallCount, 1);
  });

  test('should change tv list when data is gotten successfully', () async {
    // arrange
    when(mockGetTopRatedTv.execute()).thenAnswer(
      (_) async => const Right<Failure, List<Tv>>(tTvList),
    );

    // act
    await notifier.fetchTopRatedTv();

    // assert
    expect(notifier.state, RequestState.loaded);
    expect(notifier.tvList, tTvList);
    expect(listenerCallCount, 2);
  });

  test('should return error when data is unsuccessful', () async {
    // arrange
    when(mockGetTopRatedTv.execute()).thenAnswer(
      (_) async =>
          const Left<Failure, List<Tv>>(ServerFailure('Server Failure')),
    );

    // act
    await notifier.fetchTopRatedTv();

    // assert
    expect(notifier.state, RequestState.error);
    expect(notifier.message, 'Server Failure');
    expect(listenerCallCount, 2);
  });
}
