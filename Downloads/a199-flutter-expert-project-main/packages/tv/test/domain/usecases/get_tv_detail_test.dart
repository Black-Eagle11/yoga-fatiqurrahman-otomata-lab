import 'package:dartz/dartz.dart';
import 'package:ditonton/domain/entities/genre.dart';
import 'package:ditonton/domain/entities/season.dart';
import 'package:ditonton/domain/entities/tv_detail.dart';
import 'package:ditonton/domain/usecases/get_tv_detail.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mockito/mockito.dart';

import '../../helpers/test_helper.mocks.dart';

void main() {
  late GetTvDetail usecase;
  late MockTvRepository mockTvRepository;

  setUp(() {
    mockTvRepository = MockTvRepository();
    usecase = GetTvDetail(mockTvRepository);
  });

  const tId = 1;

  const tTvDetail = TvDetail(
    adult: false,
    backdropPath: '/path.jpg',
    episodeRunTime: <int>[60],
    firstAirDate: '2020-05-05',
    genres: <Genre>[],
    homepage: 'https://google.com',
    id: 1,
    inProduction: false,
    languages: <String>['en'],
    lastAirDate: '2020-06-06',
    name: 'Title',
    numberOfEpisodes: 10,
    numberOfSeasons: 1,
    originCountry: <String>['US'],
    originalLanguage: 'en',
    originalName: 'Original Title',
    overview: 'Overview',
    popularity: 1.0,
    posterPath: '/poster.jpg',
    seasons: <Season>[],
    status: 'Status',
    tagline: 'Tagline',
    type: 'Scripted',
    voteAverage: 1.0,
    voteCount: 1,
  );

  test('should get tv detail from the repository', () async {
    when(mockTvRepository.getTvDetail(tId))
        .thenAnswer((_) async => const Right(tTvDetail));

    final result = await usecase.execute(tId);

    expect(result, const Right(tTvDetail));
    verify(mockTvRepository.getTvDetail(tId)).called(1);
    verifyNoMoreInteractions(mockTvRepository);
  });
}
