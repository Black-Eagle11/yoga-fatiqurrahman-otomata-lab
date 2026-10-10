// lib/data/models/season_detail_model.dart

import 'package:ditonton/data/models/episode_model.dart';
import 'package:ditonton/domain/entities/season_detail.dart';
import 'package:equatable/equatable.dart';

class SeasonDetailModel extends Equatable {
  const SeasonDetailModel({
    required this.id,
    required this.name,
    required this.overview,
    required this.posterPath,
    required this.seasonNumber,
    required this.airDate,
    required this.episodes,
  });

  final int id;
  final String name;
  final String overview;
  final String? posterPath;
  final int seasonNumber;
  final String? airDate;
  final List<EpisodeModel> episodes;

  factory SeasonDetailModel.fromJson(Map<String, dynamic> json) =>
      SeasonDetailModel(
        id: (json['id'] as num?)?.toInt() ?? 0,
        name: json['name'] ?? '',
        overview: json['overview'] ?? '',
        posterPath: json['poster_path'],
        seasonNumber: (json['season_number'] as num?)?.toInt() ?? 0,
        airDate: json['air_date'],
        episodes: List<EpisodeModel>.from(
          (json['episodes'] as List? ?? [])
              .map((x) => EpisodeModel.fromJson(x as Map<String, dynamic>)),
        ),
      );

  Map<String, dynamic> toJson() => {
        'id': id,
        'name': name,
        'overview': overview,
        'poster_path': posterPath,
        'season_number': seasonNumber,
        'air_date': airDate,
        'episodes': List<dynamic>.from(episodes.map((x) => x.toJson())),
      };

  SeasonDetail toEntity() => SeasonDetail(
        id: id,
        name: name,
        overview: overview,
        posterPath: posterPath,
        seasonNumber: seasonNumber,
        airDate: airDate,
        episodes: episodes.map((e) => e.toEntity()).toList(),
      );

  @override
  List<Object?> get props => [
        id,
        name,
        overview,
        posterPath,
        seasonNumber,
        airDate,
        episodes,
      ];
}
